import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ProgressFile } from './progress-store.ts';
import { formatReport, packReport } from './report.ts';

const examplePack = resolve(import.meta.dirname, '../../../content/examples/solar-system');

describe('packReport', () => {
  it('reports facts from a pack and a progress file', async () => {
    const report = await packReport(examplePack, { version: 1, xp: 0, streak: 0, cards: {} });
    expect(report.totals.facts).toBeGreaterThan(0);
    expect(report.totals['not-seen']).toBe(report.totals.facts);
  });

  it('lists weak facts with their score', async () => {
    const empty = await packReport(examplePack, { version: 1, xp: 0, streak: 0, cards: {} });
    const lesson = empty.lessons.find((l) => l.facts.length > 0);
    const fact = lesson?.facts[0];
    if (!fact) throw new Error('example pack has no facts');

    // Find a question that tests this fact and answer it wrong twice.
    const { Pack } = await import('@game-learning/content/fs');
    const questions = await new Pack(examplePack).readQuestions();
    const question = questions.find((q) => q.factIds.includes(fact.id));
    if (!question) throw new Error('fact has no question');
    const progress: ProgressFile = {
      version: 1,
      xp: 10,
      streak: 0,
      cards: { [question.id]: { state: 1, reps: 2, lapses: 0 } as never },
      answers: {
        [question.id]: { asked: 2, right: 0, lastAt: '2026-11-23T10:00:00Z', lastCorrect: false },
      },
    };
    const text = formatReport(await packReport(examplePack, progress));
    expect(text).toContain('XP 10');
    expect(text).toContain(`${fact.id}  0/2`);
  });
});
