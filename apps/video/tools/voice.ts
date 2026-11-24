import { edgeSynthesize, isEdgeVoice } from './edge';
import { kokoroSynthesize } from './kokoro';
import { allLines, lessonFromArgs, VOICE_DIR } from './paths';
import { describeVoicing, type Synthesize, voiceLines } from './voiceCache';

/** `npm run video:voice -- <lesson>`: speaks every line of the lesson that has no audio yet. */
export async function voiceLesson(): Promise<void> {
  const { id, lesson } = lessonFromArgs();
  const lines = allLines(lesson);
  let n = 0;
  const synthesize: Synthesize = async (spoken, settings) => {
    n++;
    process.stdout.write(`  speaking ${n}: ${spoken.slice(0, 70)}\n`);
    return isEdgeVoice(settings.voice)
      ? edgeSynthesize(spoken, settings)
      : kokoroSynthesize(spoken, settings);
  };
  console.log(
    `Voicing ${id}: ${lines.length} lines with ${lesson.settings.voice} at speed ${lesson.settings.speed}.`,
  );
  const counts = await voiceLines({ lines, settings: lesson.settings, dir: VOICE_DIR, synthesize });
  console.log(describeVoicing(counts));
}

if (process.argv[1]?.endsWith('voice.ts')) {
  voiceLesson().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
