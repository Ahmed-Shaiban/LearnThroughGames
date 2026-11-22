import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { answerPositions, balanceAnswers } from '../balance.ts';
import type { StepContext } from '../context.ts';

const percent = (shares: number[]) => shares.map((s) => `${Math.round(s * 100)}%`).join(' / ');

/**
 * Step (offline, no AI): spread the right answers of multiple-choice questions over the
 * positions, so pressing "1" every time does not work. Deletes the audio of questions whose
 * choices moved; run `audio` afterwards to read just those again.
 */
export async function balance(ctx: StepContext): Promise<void> {
  if (!ctx.pack.has('questions.json')) return;
  const all = await ctx.pack.readQuestions();
  const prefixes = ctx.manifest.units
    .filter((u) => !ctx.unit || u.id === ctx.unit)
    .flatMap((u) => u.lessons.map((l) => `${l.id}-`));
  const inScope = (id: string) => prefixes.some((p) => id.startsWith(p));
  const scoped = all.filter((q) => inScope(q.id));

  const { questions, changed } = balanceAnswers(scoped);
  ctx.log(`balance: answer positions before ${percent(answerPositions(scoped))}`);
  if (changed.length === 0) {
    ctx.log('balance: already balanced');
    return;
  }
  const byId = new Map(questions.map((q) => [q.id, q]));
  await ctx.pack.writeQuestions(all.map((q) => byId.get(q.id) ?? q));

  let stale = 0;
  for (const id of changed) {
    const file = ctx.pack.path('audio', `${id}.wav`);
    if (existsSync(file)) {
      await rm(file);
      stale++;
    }
  }
  ctx.log(`balance: answer positions after  ${percent(answerPositions(questions))}`);
  ctx.log(
    `balance: moved the answer in ${changed.length} questions` +
      (stale ? `; deleted ${stale} out-of-date audio files (run "audio" to read them again)` : ''),
  );
}
