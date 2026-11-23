import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  activeProfile,
  createProfile,
  profileDir,
  readProfiles,
  renameProfile,
  setActiveProfile,
} from './profiles.ts';
import { progressFile } from './progress-store.ts';
import { settingsFile } from './settings.ts';

let home: string;
const previous = process.env.GAME_LEARNING_HOME;
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'gl-profiles-'));
  process.env.GAME_LEARNING_HOME = home;
});
afterEach(() => {
  if (previous === undefined) delete process.env.GAME_LEARNING_HOME;
  else process.env.GAME_LEARNING_HOME = previous;
});

describe('profiles', () => {
  it('starts with one default profile that keeps the original paths', () => {
    expect(activeProfile()).toMatchObject({ id: 'default' });
    expect(settingsFile()).toBe(join(home, 'settings.json'));
    expect(progressFile('pack')).toBe(join(home, 'progress', 'pack.json'));
  });

  it('gives each new profile its own settings and progress', () => {
    const sara = createProfile('Sara', true);
    expect(sara.id).toBe('sara');
    expect(activeProfile().name).toBe('Sara');
    expect(settingsFile()).toBe(join(home, 'profiles', 'sara', 'settings.json'));
    expect(progressFile('pack')).toBe(join(profileDir('sara'), 'progress', 'pack.json'));

    setActiveProfile('default');
    expect(settingsFile()).toBe(join(home, 'settings.json'));
  });

  it('makes ids unique and safe, keeps any name (Arabic too)', () => {
    const a = createProfile('أحمد');
    const b = createProfile('أحمد');
    expect(a.id).toBe('player');
    expect(b.id).toBe('player-2');
    expect(readProfiles().profiles.map((p) => p.name)).toEqual(['Player 1', 'أحمد', 'أحمد']);
    renameProfile(b.id, 'محمد');
    expect(readProfiles().profiles.at(-1)?.name).toBe('محمد');
  });

  it('refuses to switch to a profile that does not exist', () => {
    expect(() => setActiveProfile('nobody')).toThrow();
  });
});
