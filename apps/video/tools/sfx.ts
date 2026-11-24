import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { APP_DIR } from './paths';

/**
 * `npm run sfx -w @kata/video`: writes the sound effects the scenes play (spec slice 1b, E6) into
 * `public/sfx/`. They are synthesised by ffmpeg from noise and sine waves rather than downloaded,
 * so they carry no licence and can be regenerated exactly. The files are committed; this command
 * exists so a change to a sound is a change to its recipe here.
 */
const SOUNDS: Record<string, string> = {
  // A soft air sweep for a message leaving: band-limited pink noise, swelling then fading.
  whoosh:
    'anoisesrc=c=pink:d=0.5:a=0.6,highpass=f=400,lowpass=f=2600,afade=t=in:d=0.18,afade=t=out:st=0.2:d=0.3,volume=0.7',
  // A rounded blip for a message arriving.
  pop: 'sine=f=880:d=0.14,afade=t=in:d=0.005,afade=t=out:st=0.02:d=0.12,volume=0.6',
  // A dry mouse click.
  click: 'anoisesrc=c=white:d=0.03:a=0.8,highpass=f=2000,afade=t=out:d=0.03,volume=0.5',
  // Two rising tones for a name or idea landing.
  chime:
    'sine=f=660:d=0.18[a];sine=f=990:d=0.3[b];[a][b]concat=n=2:v=0:a=1,afade=t=out:st=0.25:d=0.23,volume=0.35',
};

const dir = join(APP_DIR, 'public', 'sfx');
mkdirSync(dir, { recursive: true });
for (const [name, graph] of Object.entries(SOUNDS)) {
  const file = join(dir, `${name}.wav`);
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    graph,
    '-ar',
    '48000',
    '-ac',
    '1',
    file,
  ]);
  console.log(`Wrote ${file}`);
}
