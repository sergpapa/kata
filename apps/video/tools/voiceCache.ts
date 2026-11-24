import type { LineSpec, VoiceSettings } from '../src/pipeline/types';

export { voiceKey } from '../src/pipeline/voiceKey';

export interface Synthesized {
  wav: Uint8Array;
  seconds: number;
}

export type Synthesize = (spoken: string, settings: VoiceSettings) => Promise<Synthesized>;

export async function voiceLines(_options: {
  lines: readonly LineSpec[];
  settings: VoiceSettings;
  dir: string;
  synthesize: Synthesize;
}): Promise<{ spoken: number; reused: number }> {
  throw new Error('not implemented');
}

export function describeVoicing(_counts: { spoken: number; reused: number }): string {
  throw new Error('not implemented');
}
