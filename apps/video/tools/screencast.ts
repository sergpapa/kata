import { spawn } from 'node:child_process';
import type { BrowserContext, CDPSession, Page } from '@playwright/test';
import { frameDurations } from '../src/recording/schedule';

interface Frame {
  atMs: number;
  jpeg: Buffer;
}

/**
 * Captures a page through Chrome's own screencast (the DevTools protocol), keeping the wall-clock
 * time Chrome stamped on every frame (R4). Frames arrive in device pixels, so a page laid out with
 * a device scale factor (browser zoom) is captured sharp at full size. Playwright's own recorder
 * was dropped because its videos ran 14–34% longer than real time on this machine.
 */
export class Screencast {
  private readonly frames: Frame[] = [];

  private constructor(
    private readonly session: CDPSession,
    private readonly size: { width: number; height: number },
  ) {}

  static async start(context: BrowserContext, page: Page, size: { width: number; height: number }) {
    const session = await context.newCDPSession(page);
    const cast = new Screencast(session, size);
    session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      const atMs = metadata.timestamp !== undefined ? metadata.timestamp * 1000 : Date.now();
      cast.frames.push({ atMs, jpeg: Buffer.from(data, 'base64') });
      session.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
    });
    await session.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 92,
      maxWidth: size.width,
      maxHeight: size.height,
      everyNthFrame: 1,
    });
    return cast;
  }

  async stop() {
    await this.session.send('Page.stopScreencast').catch(() => undefined);
  }

  /**
   * Writes the frames shown between `startMs` and `endMs` (wall clock) as an H.264 MP4 at `fps`,
   * so the video starts at `startMs` and keeps real time. One image goes to ffmpeg per output
   * frame: whichever captured frame was on screen at that output frame's middle, by the tested
   * `frameDurations`. (Handing ffmpeg the captured frames with durations instead stretched the
   * video, because its image input gives every still at least 0.04 s and Chrome sends frames
   * every 16 ms while something moves.)
   */
  async encode(startMs: number, endMs: number, fps: number, outFile: string) {
    const frames = [...this.frames].sort((a, b) => a.atMs - b.atMs);
    const shown = frameDurations(
      frames.map((f) => f.atMs),
      startMs,
      endMs,
    );
    const total = Math.round(((endMs - startMs) / 1000) * fps);
    const ffmpeg = spawn('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-i',
      '-',
      '-vf',
      `scale=${this.size.width}:${this.size.height},format=yuv420p`,
      '-c:v',
      'libx264',
      '-crf',
      '16',
      '-r',
      String(fps),
      outFile,
    ]);
    const done = new Promise<void>((resolve, reject) => {
      ffmpeg.on('error', reject);
      ffmpeg.on('close', (code) =>
        code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code} for ${outFile}.`)),
      );
    });
    let segment = 0;
    let segmentEnd = shown[0]!.seconds;
    for (let k = 0; k < total; k++) {
      const t = (k + 0.5) / fps;
      while (t > segmentEnd && segment < shown.length - 1) {
        segment++;
        segmentEnd += shown[segment]!.seconds;
      }
      if (!ffmpeg.stdin.write(frames[shown[segment]!.frame]!.jpeg)) {
        await new Promise((r) => ffmpeg.stdin.once('drain', r));
      }
    }
    ffmpeg.stdin.end();
    await done;
  }
}
