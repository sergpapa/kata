import type { BeatSpec } from '../../pipeline/types';
import type { SceneSpec } from '../../scenes/specs';
import { closing } from './beats/closing';
import { exchange } from './beats/exchange';
import { opening } from './beats/opening';

/**
 * FSSE Lesson 1, "What happens when your browser asks for something?", as a spoken explainer.
 * It follows the lesson's order and terms (sections 1–8) without reading the lesson aloud.
 * `spoken` spells out what Kokoro would otherwise misread: paths, versions, hosts, status codes.
 * The beats live in three files by lesson section, to keep each one readable.
 */
export const script: BeatSpec<SceneSpec>[] = [...opening, ...exchange, ...closing];
