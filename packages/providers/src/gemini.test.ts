import { describe, expect, it } from 'vitest';
import { nextDailyReset } from './gemini.ts';

describe('nextDailyReset', () => {
  it('is today at 08:00 UTC before that time, tomorrow after it', () => {
    expect(new Date(nextDailyReset(new Date('2026-11-22T07:00:00Z'))).toISOString()).toBe(
      '2026-11-22T08:00:00.000Z',
    );
    expect(new Date(nextDailyReset(new Date('2026-11-22T09:00:00Z'))).toISOString()).toBe(
      '2026-11-23T08:00:00.000Z',
    );
  });
});
