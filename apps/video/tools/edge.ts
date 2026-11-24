import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Synthesize } from './voiceCache';

/**
 * Microsoft's neural voices through the free Edge read-aloud endpoint (`edge-tts`, the owner's
 * choice on 2026-11-24, as in the NoblePenPublishing project). Free and keyless, but a consumer
 * endpoint: fine for a personal project, not a licence to sell the audio. Azure Speech serves the
 * same voices under a proper licence if that ever matters.
 */

/** Microsoft voice names look like `en-US-AndrewMultilingualNeural`; anything else is Kokoro's. */
export function isEdgeVoice(voice: string): boolean {
  return /^[a-z]{2,3}-[A-Z]{2}-\w+Neural$/.test(voice);
}

/** A speed multiplier (1.05) as the signed percentage edge-tts takes (`+5%`). */
export function edgeRate(speed: number): string {
  if (!Number.isFinite(speed) || speed <= 0)
    throw new Error(`A voice speed must be a positive number, not ${speed}.`);
  const percent = Math.round((speed - 1) * 100);
  return `${percent >= 0 ? '+' : ''}${percent}%`;
}

/**
 * The free Edge endpoint sometimes answers a valid request with no audio (`NoAudioReceived`),
 * most often during a burst of lines; the same line succeeds when asked again after a pause.
 * Five attempts, 1.5 s more apart each time, for that error only; any other failure, or a fifth
 * empty answer, stops the run.
 */
function speakWithRetry(args: string[], attempts = 5) {
  for (let attempt = 1; ; attempt++) {
    try {
      execFileSync('python', args, { stdio: 'pipe' });
      return;
    } catch (error) {
      const stderr = String((error as { stderr?: Buffer }).stderr ?? '');
      if (attempt >= attempts || !stderr.includes('NoAudioReceived')) throw error;
      // Back off before asking again: back-to-back retries were refused too (2026-11-24).
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500 * attempt);
    }
  }
}

/**
 * Speaks one line with edge-tts (Python, `pip install edge-tts`), then converts its MP3 to the
 * 24 kHz mono WAV the voice cache stores, so every engine leaves the same kind of file behind.
 * Arguments are passed without a shell, so a line's quotes and punctuation reach the voice as is.
 */
export const edgeSynthesize: Synthesize = async (spoken, { voice, speed }) => {
  const dir = mkdtempSync(join(tmpdir(), 'kata-edge-'));
  try {
    const mp3 = join(dir, 'line.mp3');
    const wav = join(dir, 'line.wav');
    speakWithRetry([
      '-m',
      'edge_tts',
      '--voice',
      voice,
      `--rate=${edgeRate(speed)}`,
      '--text',
      spoken,
      '--write-media',
      mp3,
    ]);
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      mp3,
      '-ar',
      '24000',
      '-ac',
      '1',
      wav,
    ]);
    const seconds = Number(
      execFileSync('ffprobe', [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'csv=p=0',
        wav,
      ])
        .toString()
        .trim(),
    );
    return { wav: new Uint8Array(readFileSync(wav)), seconds };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};
