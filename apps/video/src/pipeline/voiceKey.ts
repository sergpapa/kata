import type { LineSpec, VoiceSettings } from './types';

export function spokenText(_line: LineSpec): string {
  throw new Error('not implemented');
}

export function voiceKey(_line: LineSpec, _settings: VoiceSettings): string {
  throw new Error('not implemented');
}
