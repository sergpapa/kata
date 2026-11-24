import { type ChildProcess, spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Browser, chromium, type Page } from '@playwright/test';
import { type Recording, recordings } from '../src/lessons/recordings';
import { buildTimeline, scriptLines, secondsFromManifest } from '../src/pipeline/timeline';
import { planSignature } from '../src/recording/plan';
import type { Plan } from '../src/recording/RecordingVideo';
import { findOverruns, scheduleActions } from '../src/recording/schedule';
import type { Area } from '../src/recording/types';
import { measure, perform } from './devtoolsActions';
import { APP_DIR, VOICE_DIR } from './paths';
import { Screencast } from './screencast';
import { synthesize } from './synthesize';
import { describeVoicing, readManifest, voiceLines } from './voiceCache';

/**
 * `npm run video:record -- <recording>`: records a narrated lesson moment from the real kit, the
 * real page and Chrome's real DevTools (spec `lesson-recordings.md`). Voices the lines first so
 * the voice sets the schedule, performs each line's action as the line starts, then writes the two
 * recordings (frame-timed to the wall clock, starting at the plan's start) and a plan of outline
 * boxes to `public/recordings/<id>/` for the render.
 */

const DEBUG_PORT = 9333;
const REPO = join(APP_DIR, '..', '..');

const sleepUntil = (at: number) => new Promise((r) => setTimeout(r, Math.max(0, at - Date.now())));

/**
 * Starts the kit's server as the learner does, and waits for its listening line (R8). It fails if
 * the server exits first or stays silent for 10 s, and kills the server it started either way, so
 * a failed start never leaves port 4315 taken. Anything on stderr (a Node warning, say) is shown,
 * not taken as failure.
 */
function startKit(recording: Recording): Promise<ChildProcess> {
  const server = spawn('node', ['server.mjs', String(recording.kit.port)], {
    cwd: join(REPO, recording.kit.dir),
  });
  return new Promise((resolve, reject) => {
    let errors = '';
    const fail = (message: string) => {
      clearTimeout(timer);
      server.kill();
      reject(new Error(`The kit server failed to start (${recording.kit.dir}): ${message}`));
    };
    const timer = setTimeout(() => fail(`no listening line within 10 s. ${errors.trim()}`), 10_000);
    server.stdout.on('data', (d: Buffer) => {
      if (/listening/i.test(String(d))) {
        clearTimeout(timer);
        resolve(server);
      }
    });
    server.stderr.on('data', (d: Buffer) => {
      errors += String(d);
      process.stderr.write(`  kit: ${String(d)}`);
    });
    server.on('error', (error) => fail(error.message));
    server.on('exit', (code) => fail(`it exited with code ${code}. ${errors.trim()}`));
  });
}

/**
 * The DevTools frontend address for one page, found by that page's (unique) URL. Chrome updates
 * its target list a moment after a navigation, so it is asked again for up to 3 s.
 */
async function devtoolsFor(page: Page): Promise<string> {
  const url = page.url();
  for (const deadline = Date.now() + 3000; ;) {
    const targets = (await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json()) as {
      id: string;
      url: string;
      type: string;
    }[];
    const target = targets.find((t) => t.type === 'page' && t.url === url);
    if (target) {
      return `http://127.0.0.1:${DEBUG_PORT}/devtools/inspector.html?ws=127.0.0.1:${DEBUG_PORT}/devtools/page/${target.id}`;
    }
    if (Date.now() > deadline)
      throw new Error(`Chrome did not list the recorded page (${url}) for DevTools.`);
    await new Promise((r) => setTimeout(r, 200));
  }
}

/**
 * A page at its recording's full size, zoomed with CSS on its root element (like browser zoom):
 * it lays out narrower and draws larger, so DevTools' small text is readable, and Chrome's
 * screencast still delivers frames at the full size. (Device scaling was tried: headless
 * screencast frames come back at layout size, so it only blurred.)
 */
async function fullSizePage(browser: Browser, area: Area) {
  const context = await browser.newContext({
    viewport: { width: area.recordedWidth, height: area.recordedHeight },
    colorScheme: 'light',
  });
  return { context, page: await context.newPage() };
}

/**
 * A script that sets CSS zoom on a page's root element, now and whenever its document is replaced.
 * Plain text rather than a function: the TypeScript runner wraps functions in a helper that does
 * not exist inside the page Playwright sends them to.
 */
const zoomRoot = (factor: number) => `(() => {
  const apply = () => {
    if (document.documentElement) document.documentElement.style.setProperty('zoom', '${factor}');
  };
  apply();
  document.addEventListener('readystatechange', apply);
})();`;

export async function record(id: string): Promise<void> {
  const recording = recordings[id];
  if (!recording)
    throw new Error(`No recording "${id}". Known: ${Object.keys(recordings).join(', ')}.`);
  const lines = recording.script.flatMap(scriptLines);
  console.log(`Voicing ${id}: ${lines.length} lines.`);
  const voiced = await voiceLines({
    lines,
    settings: recording.settings,
    dir: VOICE_DIR,
    synthesize,
  });
  console.log(describeVoicing(voiced));
  const timeline = buildTimeline(
    recording.script,
    secondsFromManifest(readManifest(VOICE_DIR), recording.settings),
    recording.fps,
  );
  const schedule = scheduleActions(recording.script, timeline);
  const focusByLine = new Map(
    recording.script.flatMap((beat) =>
      scriptLines(beat).map((l, i) => [l.id, beat.lines[i]!.focus] as const),
    ),
  );
  const { layout, zoom } = recording;

  const raw = join(APP_DIR, 'out', 'recordings', id);
  rmSync(raw, { recursive: true, force: true });
  mkdirSync(raw, { recursive: true });
  const kit = await startKit(recording);
  let browser: Browser | undefined;
  try {
    browser = await chromium.launch({
      channel: 'chrome',
      headless: true,
      args: [`--remote-debugging-port=${DEBUG_PORT}`],
    });
    const cafe = await fullSizePage(browser, layout.page);
    await cafe.context.addInitScript({ content: zoomRoot(zoom.page) });
    const page = cafe.page;
    // A unique address, so this page cannot be mistaken for any other blank tab, and its DevTools
    // address is looked up before the DevTools page itself exists.
    await page.goto('about:blank#kata-recording');
    const inspector = await devtoolsFor(page);

    const tools = await fullSizePage(browser, layout.devtools);
    const devtools = tools.page;
    // DevTools opened remotely shows its own copy of the page; switch that off, so the page
    // appears once, on the left, as when DevTools is docked.
    await tools.context.addInitScript(() => {
      localStorage.setItem('screencast-enabled', 'false');
      localStorage.setItem('screencastEnabled', 'false');
    });
    await devtools.goto(inspector);
    await devtools.getByRole('tab', { name: 'Elements' }).first().waitFor({ timeout: 15_000 });
    // DevTools resets its root zoom while it starts, so zoom it once it has loaded.
    await devtools.evaluate(zoomRoot(zoom.devtools));

    const size = (area: Area) => ({ width: area.recordedWidth, height: area.recordedHeight });
    const pageCast = await Screencast.start(cafe.context, page, size(layout.page));
    const toolsCast = await Screencast.start(tools.context, devtools, size(layout.devtools));
    await devtools.waitForTimeout(1500);

    const base = `http://127.0.0.1:${recording.kit.port}`;
    const boxes: Plan['boxes'] = {};
    const finished: number[] = [];
    const start = Date.now();
    for (const step of schedule) {
      await sleepUntil(start + step.atMs);
      try {
        await perform(step.action, step.lineId, page, devtools, base);
        const focus = focusByLine.get(step.lineId);
        if (focus) {
          await devtools.waitForTimeout(350);
          // Boxes come back in viewport pixels with the CSS zoom applied: the recording's pixels.
          boxes[step.lineId] = {
            on: focus.on,
            box: await measure(focus, step.lineId, page, devtools),
          };
        }
      } catch (error) {
        // Keep what both pages showed when the step failed, so the cause can be seen (R8).
        // A screenshot that fails (the browser may be what broke) must not hide the step's error.
        await page.screenshot({ path: join(raw, 'failed-page.png') }).catch(() => undefined);
        await devtools
          .screenshot({ path: join(raw, 'failed-devtools.png') })
          .catch(() => undefined);
        throw error;
      }
      finished.push(Date.now() - start);
      console.log(`  ${step.lineId} ${step.action.kind} at ${(step.atMs / 1000).toFixed(1)} s`);
    }
    const overruns = findOverruns(schedule, finished);
    if (overruns.length > 0) {
      throw new Error(
        `Actions ran into the next line: ${overruns.join(', ')}. Nothing was written.`,
      );
    }
    const end = start + (timeline.durationInFrames / timeline.fps) * 1000;
    await sleepUntil(end + 300);
    await pageCast.stop();
    await toolsCast.stop();

    const out = join(APP_DIR, 'public', 'recordings', id);
    mkdirSync(out, { recursive: true });
    await pageCast.encode(start, end, recording.fps, join(out, 'page.mp4'));
    await toolsCast.encode(start, end, recording.fps, join(out, 'devtools.mp4'));
    const plan: Plan = { signature: planSignature(recording.script, recording.settings), boxes };
    writeFileSync(join(out, 'plan.json'), JSON.stringify(plan, null, 2));
    console.log(`Wrote ${out}`);
  } finally {
    await browser?.close();
    kit.kill();
  }
}

if (process.argv[1]?.endsWith('record.ts')) {
  const id = process.argv[2];
  const run = id
    ? record(id)
    : Promise.reject(
        new Error('Name a recording, e.g. `npm run video:record -- fsse-05-network`.'),
      );
  run.catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
