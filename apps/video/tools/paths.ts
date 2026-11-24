import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { lessonById, type Lesson } from '../src/lessons';
import { scriptLines } from '../src/pipeline/timeline';

/** `apps/video`, wherever the command is run from. */
export const APP_DIR = fileURLToPath(new URL('..', import.meta.url));
export const VOICE_DIR = join(APP_DIR, 'public', 'voice');
export const OUT_DIR = join(APP_DIR, 'out');

/** The lesson named on the command line, e.g. `npm run video:render -- fsse-01`. */
export function lessonFromArgs(): { id: string; lesson: Lesson } {
  const id = process.argv[2];
  if (!id) throw new Error('Name a lesson, e.g. `npm run video:render -- fsse-01`.');
  return { id, lesson: lessonById(id) };
}

/** Every line of a lesson, in order, with its id: what the voice command speaks. */
export function allLines(lesson: Lesson) {
  return lesson.script.flatMap(scriptLines);
}
