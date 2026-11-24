import type { VoiceSettings } from '../src/pipeline/types';
import { edgeSynthesize, isEdgeVoice } from './edge';
import { kokoroSynthesize } from './kokoro';
import type { Synthesize } from './voiceCache';

/**
 * Speaks a line with whichever engine owns the voice: Microsoft voices (`en-US-…Neural`) through
 * edge-tts, anything else through Kokoro. Every command voices through this, so a lesson or a
 * recording can change voice by settings alone.
 */
export const synthesize: Synthesize = (spoken: string, settings: VoiceSettings) =>
  isEdgeVoice(settings.voice)
    ? edgeSynthesize(spoken, settings)
    : kokoroSynthesize(spoken, settings);
