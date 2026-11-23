import { type Fact, FactKind } from '@game-learning/content';
import { z } from 'zod';
import { audienceText, range, type StepContext, selectedUnits } from '../context.ts';
import { FACTS_SYSTEM, pagesAsText } from '../prompts.ts';

const DraftFact = z.object({
  statement: z.string(),
  kind: FactKind,
  pages: z.array(z.number().int()),
  importance: z.enum(['core', 'supporting']),
});

/**
 * Fewer facts than this per page looks like a lazy answer. Strong models found 2.5–4 per page
 * in the grade 4 science book; the weakest model once returned 1 fact for 4 pages.
 */
export const MIN_FACTS_PER_PAGE = 2;

export const isThin = (factCount: number, pageCount: number) =>
  factCount < MIN_FACTS_PER_PAGE * pageCount;

/** The models stronger than `answered` in the ladder (empty when it was the strongest). */
export function strongerThan(ladder: string[], answered: string | undefined): string[] {
  const index = answered ? ladder.indexOf(answered) : -1;
  return index > 0 ? ladder.slice(0, index) : [];
}

/** Step 2: list every piece of knowledge, lesson by lesson. This list is the "nothing lost" ledger. */
export async function facts(ctx: StepContext): Promise<void> {
  const existing = ctx.pack.has('facts.json') ? await ctx.pack.readFacts() : [];
  let all = existing;
  const stillThin: string[] = [];
  for (const unit of selectedUnits(ctx)) {
    for (const lesson of unit.lessons) {
      const done = existing.some((f) => f.lessonId === lesson.id);
      if (done && !ctx.force) continue;
      const pages = await Promise.all(range(lesson.pages).map((p) => ctx.pack.readSourcePage(p)));
      const ask = (models: string[]) =>
        ctx.llm.generateJson({
          models,
          system: FACTS_SYSTEM,
          schema: z.object({ facts: z.array(DraftFact) }),
          temperature: 0,
          parts: [
            {
              text: `Audience: ${audienceText(ctx.manifest)}.\nUnit: ${unit.title}\nLesson: ${lesson.title}\n\n${pagesAsText(pages)}`,
            },
          ],
        });

      let result = await ask(ctx.models.hard);
      if (isThin(result.facts.length, pages.length)) {
        const stronger = strongerThan(ctx.models.hard, ctx.llm.lastModel);
        ctx.log(
          `facts: ${lesson.id} → only ${result.facts.length} facts for ${pages.length} pages` +
            (stronger.length ? '; retrying with a stronger model' : ''),
        );
        if (stronger.length) {
          try {
            const retry = await ask(stronger);
            if (retry.facts.length > result.facts.length) result = retry;
          } catch (error) {
            ctx.log(`facts: ${lesson.id} retry failed (${String(error).slice(0, 120)})`);
          }
        }
        if (isThin(result.facts.length, pages.length)) stillThin.push(lesson.id);
      }

      const lessonFacts: Fact[] = result.facts.map((f, i) => ({
        ...f,
        id: `${lesson.id}-f${String(i + 1).padStart(2, '0')}`,
        unitId: unit.id,
        lessonId: lesson.id,
      }));
      all = [...all.filter((f) => f.lessonId !== lesson.id), ...lessonFacts];
      await ctx.pack.writeFacts(all);
      ctx.log(`facts: ${lesson.id} → ${lessonFacts.length} facts`);
    }
  }
  if (stillThin.length) {
    ctx.log(
      `facts: ⚠ still few facts, please check by hand: ${stillThin.join(', ')} (lessons that are mostly pictures may be fine)`,
    );
  }
}
