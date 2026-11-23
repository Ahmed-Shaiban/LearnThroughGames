import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Pack } from '@game-learning/content/fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ProgressFile } from './progress-store.ts';
import { weeklyDue, weeklyHtml, weeklySummary } from './weekly.ts';

const examplePack = resolve(import.meta.dirname, '../../../content/examples/solar-system');
const now = new Date(2026, 10, 23, 18, 0);

let home: string;
const previous = process.env.GAME_LEARNING_HOME;
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'gl-weekly-'));
  process.env.GAME_LEARNING_HOME = home;
});
afterEach(() => {
  if (previous === undefined) delete process.env.GAME_LEARNING_HOME;
  else process.env.GAME_LEARNING_HOME = previous;
});

describe('weeklySummary', () => {
  it('adds up the last 7 days and lists learned and weak facts', async () => {
    const questions = await new Pack(examplePack).readQuestions();
    const [strongQ, weakQ] = questions as [(typeof questions)[0], (typeof questions)[0]];
    const progress: ProgressFile = {
      version: 1,
      xp: 0,
      streak: 0,
      cards: {
        [strongQ.id]: { state: 2, reps: 3, lapses: 0 } as never,
        [weakQ.id]: { state: 1, reps: 2, lapses: 0 } as never,
      },
      answers: {
        [strongQ.id]: { asked: 3, right: 3, lastAt: now.toISOString(), lastCorrect: true },
        [weakQ.id]: { asked: 2, right: 0, lastAt: now.toISOString(), lastCorrect: false },
      },
      days: {
        '2026-11-23': { asked: 4, right: 3, playMs: 20 * 60_000 },
        '2026-11-20': { asked: 10, right: 8, playMs: 25 * 60_000 },
        '2026-11-10': { asked: 50, right: 50 }, // older than a week
      },
    };
    const summary = await weeklySummary(examplePack, { now, dailyGoal: 10, progress });
    expect(summary).toMatchObject({
      from: '2026-11-17',
      to: '2026-11-23',
      asked: 14,
      right: 11,
      playMinutes: 45,
      daysPlayed: 2,
      goalDays: 1,
    });
    expect(summary.learned.length).toBeGreaterThan(0);
    expect(summary.weak.length).toBeGreaterThan(0);
    expect(weeklyHtml(summary, 'ar')).toContain('dir="rtl"');
  });
});

describe('weeklyDue', () => {
  it('shows the first summary a week after the first start, then weekly', () => {
    expect(weeklyDue(now)).toBe(false);
    expect(weeklyDue(new Date(now.getTime() + 3 * 86_400_000))).toBe(false);
    expect(weeklyDue(new Date(now.getTime() + 7 * 86_400_000))).toBe(true);
    expect(weeklyDue(new Date(now.getTime() + 8 * 86_400_000))).toBe(false);
  });
});
