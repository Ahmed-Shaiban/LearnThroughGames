import { describe, expect, it } from 'vitest';
import { isThin, MIN_FACTS_PER_PAGE, strongerThan } from './facts.ts';

describe('isThin', () => {
  it('flags fewer than the minimum facts per page', () => {
    expect(isThin(1, 4)).toBe(true);
    expect(isThin(MIN_FACTS_PER_PAGE * 4, 4)).toBe(false);
    expect(isThin(13, 4)).toBe(false);
  });
});

describe('strongerThan', () => {
  const ladder = ['hydrogen', 'flash', 'lite'];
  it('keeps only the models above the one that answered', () => {
    expect(strongerThan(ladder, 'lite')).toEqual(['hydrogen', 'flash']);
    expect(strongerThan(ladder, 'flash')).toEqual(['hydrogen']);
  });
  it('has nothing stronger than the strongest, or an unknown model', () => {
    expect(strongerThan(ladder, 'hydrogen')).toEqual([]);
    expect(strongerThan(ladder, undefined)).toEqual([]);
    expect(strongerThan(ladder, 'other')).toEqual([]);
  });
});
