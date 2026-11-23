import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import type { Question } from '@game-learning/content';
import type { StepContext } from '../context.ts';
import { selectedUnits } from '../context.ts';

// Number words match the keys the player presses (1-4).
const WORDS: Record<string, { numbers: string[]; trueFalse: string }> = {
  ar: { numbers: ['واحد', 'اثنان', 'ثلاثة', 'أربعة'], trueFalse: 'صح أم خطأ؟' },
  en: { numbers: ['One', 'Two', 'Three', 'Four'], trueFalse: 'True or false?' },
};

/**
 * What is read aloud for a question: the prompt, a blank line, then one numbered choice per line.
 * Line breaks mark pauses (a longer one after the question); voice providers turn them into gaps.
 */
export function speechText(question: Question, language: string): string {
  const words = WORDS[language.split('-')[0] ?? 'en'] ?? WORDS.en;
  if (!words) return question.prompt;
  if (question.type === 'true-false') return [question.prompt, '', words.trueFalse].join('\n');
  // Typed answers have no choices; ordering and matching items are shuffled on screen,
  // so pre-made audio can only read the question itself.
  if (question.type !== 'multiple-choice') return question.prompt;
  const choices = question.choices.map((c, i) => `${words.numbers[i] ?? i + 1}: ${c}.`);
  return [question.prompt, '', ...choices].join('\n');
}

/**
 * Step: read every question aloud once, ahead of time, so play needs no internet.
 * Writes <pack>/audio/<questionId>.wav and skips files that already exist (resume tomorrow
 * if the free tier's daily limit is reached).
 */
export async function audio(ctx: StepContext): Promise<void> {
  if (!ctx.tts) throw new Error('No text-to-speech provider configured');
  const units = selectedUnits(ctx);
  const lessonIds = new Set(units.flatMap((u) => u.lessons.map((l) => l.id)));
  const questions = (await ctx.pack.readQuestions()).filter((q) =>
    [...lessonIds].some((id) => q.id.startsWith(`${id}-`)),
  );
  await mkdir(ctx.pack.path('audio'), { recursive: true });
  const todo = questions.filter(
    (q) => ctx.force || !existsSync(ctx.pack.path('audio', `${q.id}.wav`)),
  );
  ctx.log(`audio: ${todo.length} of ${questions.length} questions to read aloud`);

  let done = 0;
  const failed: string[] = [];
  for (const question of todo) {
    try {
      const speech = await ctx.tts.speak(speechText(question, ctx.manifest.language));
      await writeFile(ctx.pack.path('audio', `${question.id}.wav`), speech.data);
      done++;
      ctx.log(`audio: ${question.id} (${speech.seconds.toFixed(1)} s) ${done}/${todo.length}`);
    } catch (error) {
      // One bad answer from the model must not stop the whole run; rerun later to retry.
      failed.push(question.id);
      ctx.log(`audio: ${question.id} failed: ${String(error).slice(0, 200)}`);
    }
  }
  ctx.log(
    failed.length
      ? `audio: done, ${failed.length} failed (run again to retry): ${failed.join(', ')}`
      : 'audio: done',
  );
}
