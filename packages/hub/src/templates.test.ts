import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, TEMPLATES } from './settings.ts';
import {
  exportTemplateFile,
  importTemplateFile,
  listOwnTemplates,
  readOwnTemplate,
  saveOwnTemplate,
} from './templates.ts';

let home: string;
const previous = process.env.GAME_LEARNING_HOME;
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'gl-templates-'));
  process.env.GAME_LEARNING_HOME = home;
});
afterEach(() => {
  if (previous === undefined) delete process.env.GAME_LEARNING_HOME;
  else process.env.GAME_LEARNING_HOME = previous;
});

const settingsWith = (values: Record<string, unknown>) => {
  const file = join(home, 'settings.json');
  writeFileSync(file, JSON.stringify(values));
  return file;
};

describe('built-in templates', () => {
  it('apply their values, and values in the file still win', () => {
    const settings = loadSettings(settingsWith({ preset: 'student', warmUpQuestions: 1 }));
    expect(settings).toMatchObject({ ...TEMPLATES.student.settings, warmUpQuestions: 1 });
  });

  it('have a name and a description in Arabic and English', () => {
    for (const t of Object.values(TEMPLATES)) {
      expect(t.name.ar && t.name.en && t.description.ar && t.description.en).toBeTruthy();
    }
  });
});

describe('own templates', () => {
  it('saves settings as a template and uses it like a built-in one', () => {
    const id = saveOwnTemplate('Night study', {
      packDir: 'C:/somewhere',
      preset: 'gentle',
      cooldownSeconds: 5,
      voice: false,
    });
    expect(id).toBe('my-night-study');
    expect(readOwnTemplate(id)?.settings).toEqual({ cooldownSeconds: 5, voice: false });
    expect(loadSettings(settingsWith({ preset: id }))).toMatchObject({
      preset: id,
      cooldownSeconds: 5,
      voice: false,
    });
  });

  it('exports and imports a template file (a teacher shares it)', () => {
    const id = saveOwnTemplate('Class 4B', { askEveryMinutes: 7 }, 'For our class');
    const file = join(home, 'shared.json');
    exportTemplateFile(id, file);
    const imported = importTemplateFile(file);
    expect(imported).toBe('my-class-4b-2');
    expect(listOwnTemplates().map((t) => t.name)).toEqual(['Class 4B', 'Class 4B']);
    expect(JSON.parse(readFileSync(file, 'utf8')).description).toBe('For our class');
  });

  it('refuses files that are not templates, and ignores bad values in them', () => {
    const bad = join(home, 'bad.json');
    writeFileSync(bad, JSON.stringify({ hello: 1 }));
    expect(() => importTemplateFile(bad)).toThrow(/not a Game Learning settings template/);

    const id = saveOwnTemplate('Odd', { cooldownSeconds: 'often', voice: false });
    const settings = loadSettings(settingsWith({ preset: id }));
    expect(settings.cooldownSeconds).toBe(DEFAULT_SETTINGS.cooldownSeconds);
    expect(settings.voice).toBe(false);
  });
});
