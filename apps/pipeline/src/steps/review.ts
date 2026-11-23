import { QuestionIssue } from '@game-learning/content';
import { z } from 'zod';
import { type StepContext, selectedUnits } from '../context.ts';
import { questionsAsText, REVIEW_SYSTEM, unitFactsAsText } from '../prompts.ts';

/**
 * Step: a second model checks every question against the facts: a wrong answer key, two right
 * choices, or a question the facts cannot answer would teach a child something false.
 * Results go to coverage.json (`questionIssues`); nothing is changed automatically.
 */
export async function review(ctx: StepContext): Promise<void> {
  if (!ctx.pack.has('questions.json')) return;
  const facts = await ctx.pack.readFacts();
  const questions = await ctx.pack.readQuestions();
  const found: QuestionIssue[] = [];
  const reviewed = new Set<string>();
  const weak: string[] = [];

  for (const unit of selectedUnits(ctx)) {
    const unitFacts = facts.filter((f) => f.unitId === unit.id);
    for (const source of unit.lessons) {
      const lessonQuestions = questions.filter((q) => q.id.startsWith(`${source.id}-`));
      if (lessonQuestions.length === 0) continue;
      const result = await ctx.llm.generateJson({
        models: ctx.models.hard,
        system: REVIEW_SYSTEM,
        schema: z.object({ issues: z.array(QuestionIssue) }),
        temperature: 0,
        parts: [
          {
            text: [
              '## Facts',
              unitFactsAsText(unitFacts, source.id),
              '',
              '## Questions',
              questionsAsText(lessonQuestions),
            ].join('\n'),
          },
        ],
      });
      const known = new Set(lessonQuestions.map((q) => q.id));
      const issues = result.issues.filter((i) => known.has(i.questionId));
      found.push(...issues);
      for (const q of lessonQuestions) reviewed.add(q.id);
      const high = issues.filter((i) => i.severity === 'high').length;
      const by = ctx.llm.lastModel;
      ctx.log(
        `review: ${source.id} → ${issues.length} question issue(s), ${high} serious${by ? ` (by ${by})` : ''}`,
      );
      // A check is only as good as the checker: the weakest model tends to approve everything.
      if (by && by === ctx.models.hard.at(-1) && ctx.models.hard.length > 1) weak.push(source.id);
    }
  }
  if (weak.length) {
    ctx.log(`review: ⚠ checked only by the weakest model, run again later: ${weak.join(', ')}`);
  }

  const coverage = await ctx.pack.readCoverage();
  // Replace the results for the questions reviewed now; keep the others.
  const kept = coverage.questionIssues.filter((i) => !reviewed.has(i.questionId));
  await ctx.pack.writeCoverage({ ...coverage, questionIssues: [...kept, ...found] });
  for (const issue of found.filter((i) => i.severity === 'high')) {
    ctx.log(`review: ⚠ ${issue.questionId} (${issue.kind}): ${issue.problem}`);
  }
  ctx.log(
    `review: ${reviewed.size} questions checked, ${found.length} issue(s), ${found.filter((i) => i.severity === 'high').length} serious`,
  );
}
