import { describe, expect, it } from 'vitest';
import { addAnswer, buildReport, type ReportInput } from './report.ts';

const at = (minute: number) => new Date(Date.UTC(2026, 10, 23, 10, minute));

function input(overrides: Partial<ReportInput> = {}): ReportInput {
  return {
    lessons: [{ id: 'l1', title: 'Cells', unitTitle: 'Unit 1' }],
    facts: [
      { id: 'f1', lessonId: 'l1', statement: 'Cells are the units of life.' },
      { id: 'f2', lessonId: 'l1', statement: 'A microscope makes things look bigger.' },
      { id: 'f3', lessonId: 'l1', statement: 'Cells have a membrane.' },
      { id: 'f4', lessonId: 'l1', statement: 'Never asked.' },
    ],
    questions: [
      { id: 'q1', factIds: ['f1'] },
      { id: 'q2', factIds: ['f2'] },
      { id: 'q3', factIds: ['f3'] },
      { id: 'q4', factIds: ['f4'] },
    ],
    cards: {
      q1: { state: 2, reps: 3, lapses: 0 },
      q2: { state: 1, reps: 2, lapses: 0 },
      q3: { state: 3, reps: 3, lapses: 1 },
    },
    answers: {
      q1: { asked: 3, right: 3, lastAt: at(3).toISOString(), lastCorrect: true },
      q2: { asked: 2, right: 2, lastAt: at(2).toISOString(), lastCorrect: true },
      q3: { asked: 3, right: 1, lastAt: at(4).toISOString(), lastCorrect: false },
    },
    xp: 50,
    ...overrides,
  };
}

describe('buildReport', () => {
  it('sorts facts into strong, learning, weak and not seen', () => {
    const report = buildReport(input());
    const status = Object.fromEntries(report.lessons[0]?.facts.map((f) => [f.id, f.status]) ?? []);
    expect(status).toEqual({ f1: 'strong', f2: 'learning', f3: 'weak', f4: 'not-seen' });
    expect(report.lessons[0]?.counts).toEqual({ strong: 1, learning: 1, weak: 1, 'not-seen': 1 });
    expect(report.totals).toMatchObject({ facts: 4, asked: 8, right: 6 });
    expect(report.xp).toBe(50);
  });

  it('marks a fact weak when its last answer was wrong, even with a good record', () => {
    const report = buildReport(
      input({
        answers: { q1: { asked: 10, right: 9, lastAt: at(9).toISOString(), lastCorrect: false } },
      }),
    );
    expect(report.lessons[0]?.facts[0]?.status).toBe('weak');
  });

  it('works with old progress files that have only cards', () => {
    const { answers: _none, ...old } = input();
    const report = buildReport(old);
    const status = report.lessons[0]?.facts.map((f) => f.status);
    expect(status).toEqual(['strong', 'learning', 'weak', 'not-seen']);
  });
});

describe('addAnswer', () => {
  it('counts answers and remembers the last one', () => {
    const first = addAnswer(undefined, true, at(1));
    const second = addAnswer(first, false, at(2));
    expect(second).toEqual({
      asked: 2,
      right: 1,
      lastAt: at(2).toISOString(),
      lastCorrect: false,
    });
  });
});
