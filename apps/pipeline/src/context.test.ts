import type { PackManifest } from '@game-learning/content';
import { describe, expect, it } from 'vitest';
import { audienceText, languageName } from './context.ts';

describe('audienceText', () => {
  it('names the pack language so the model does not switch language', () => {
    const manifest = {
      language: 'en',
      subject: 'science',
      audience: { grade: 4, ageRange: '9-10' },
    } as PackManifest;
    expect(audienceText(manifest)).toContain('Write everything in English');
  });

  it('knows Arabic and falls back to the code for unknown tags', () => {
    expect(languageName('ar')).toBe('Arabic');
    expect(languageName('not a tag!')).toBe('not a tag!');
  });
});
