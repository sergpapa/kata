import { KokoroTTS } from 'kokoro-js';
import type { Synthesize } from './voiceCache';

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';

let model: Promise<KokoroTTS> | undefined;

type Voice = NonNullable<NonNullable<Parameters<KokoroTTS['generate']>[1]>['voice']>;

/**
 * Kokoro on this machine's CPU (ADR 0026). The first call downloads the model from Hugging Face
 * once (about 90 MB, cached by transformers.js); after that nothing needs the network.
 */
export const kokoroSynthesize: Synthesize = async (spoken, { voice, speed }) => {
  model ??= KokoroTTS.from_pretrained(MODEL, { dtype: 'q8', device: 'cpu' });
  const audio = await (await model).generate(spoken, { voice: voice as Voice, speed });
  return { wav: new Uint8Array(audio.toWav()), seconds: audio.audio.length / audio.sampling_rate };
};
