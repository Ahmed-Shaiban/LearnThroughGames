import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { profileDir } from './profiles.ts';

/**
 * Player settings, editable without touching code:
 *   %APPDATA%\game-learning\settings.json (see configDir() for other systems)
 * Every field is optional; missing fields use the defaults below.
 */
export const PRESET_NAMES = ['gentle', 'student', 'challenge', 'hardcore'] as const;
export type PresetName = (typeof PRESET_NAMES)[number];

export const Settings = z.object({
  /**
   * A named bundle of values (see PRESETS). Values written in the file win over the preset,
   * so remove a field to let the preset decide it.
   */
  preset: z.enum(PRESET_NAMES).default('gentle'),
  /** Content pack folder to study. */
  packDir: z.string().optional(),
  /** Seconds between two questions after deaths. */
  cooldownSeconds: z.number().min(0).max(3600).default(30),
  /** When to ask: after a death. */
  askOnDeath: z.boolean().default(true),
  /** When to ask: when resting at a bench (a calm moment for a review). */
  askAtBench: z.boolean().default(true),
  /** When to ask: on entering a new area of the game. */
  askOnNewArea: z.boolean().default(false),
  /** When to ask: just before a boss fight. */
  askBeforeBoss: z.boolean().default(false),
  /** When to ask: every N minutes of play (0 = never). */
  askEveryMinutes: z.number().min(0).max(240).default(0),
  /** In-game currency (Geo in Hollow Knight) for a right answer, when the game supports it. */
  currencyReward: z.number().int().min(0).max(1000).default(50),
  /** Give rewards inside the game. When false, only XP in the companion. */
  rewardsInGame: z.boolean().default(true),
  /**
   * When to show the small XP badge: "always", "with-questions" (only while a question is on
   * screen) or "never". Ctrl+Shift+H hides or shows it at any time.
   */
  xpBadge: z.enum(['always', 'with-questions', 'never']).default('always'),
  /** Read questions aloud when the pack has audio files. */
  voice: z.boolean().default(true),
  /** Size of the question card text: 1 = normal, 1.5 = 50% bigger. */
  textScale: z.number().min(0.5).max(3).default(1),
  /**
   * Where questions appear: "game" (inside the game, when its mod can draw them: works in full
   * screen and with a controller) or "overlay" (always on the companion window).
   */
  questionScreen: z.enum(['game', 'overlay']).default('game'),
});
export type Settings = z.infer<typeof Settings>;

/**
 * Presets: one choice for most players; single settings stay available (ADR 0008).
 * `gentle` is the built-in defaults. New difficulty settings add their values here.
 */
export const PRESETS: Record<PresetName, Partial<Settings>> = {
  gentle: {},
  student: { cooldownSeconds: 20, askOnNewArea: true, askEveryMinutes: 10 },
  challenge: { cooldownSeconds: 10, currencyReward: 30, askOnNewArea: true, askBeforeBoss: true },
  hardcore: {
    cooldownSeconds: 0,
    currencyReward: 20,
    askOnNewArea: true,
    askBeforeBoss: true,
    askEveryMinutes: 5,
  },
};

export const DEFAULT_SETTINGS: Settings = Settings.parse({});

/** The active profile's settings file (see profiles.ts). */
export function settingsFile(): string {
  return join(profileDir(), 'settings.json');
}

/** What a new settings file contains: the preset, plus the settings no preset changes. */
function starterFile(): Record<string, unknown> {
  const { preset, xpBadge, voice, textScale, questionScreen } = DEFAULT_SETTINGS;
  return { preset, xpBadge, voice, textScale, questionScreen };
}

/**
 * Reads the settings in layers: built-in defaults → preset → values written in the file.
 * A missing file gives the defaults (and is created, so players can find and edit it).
 * A bad value falls back on its own and is reported through `log`: a typo must never stop
 * a play session or reset the other settings.
 */
export function loadSettings(
  file: string = settingsFile(),
  log: (message: string) => void = () => {},
): Settings {
  if (!existsSync(file)) {
    try {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, `${JSON.stringify(starterFile(), null, 2)}\n`);
      log(`settings: created ${file} with the defaults`);
    } catch {
      // Read-only folder: fine, defaults still apply.
    }
    return DEFAULT_SETTINGS;
  }
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    log(`settings: ${file} is not valid JSON (${String(error)}); using the defaults`);
    return DEFAULT_SETTINGS;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    log(`settings: ${file} must be a JSON object; using the defaults`);
    return DEFAULT_SETTINGS;
  }

  // Keep only the values written in the file that are valid; report the others.
  const raw = data as Record<string, unknown>;
  const written: Record<string, unknown> = {};
  for (const key of Object.keys(Settings.shape) as Array<keyof Settings>) {
    if (raw[key] === undefined) continue;
    const field = Settings.shape[key].safeParse(raw[key]);
    if (field.success) {
      written[key] = field.data;
    } else {
      log(
        `settings: ${file} invalid "${key}", using default (${JSON.stringify(DEFAULT_SETTINGS[key])})`,
      );
    }
  }
  const preset = (written.preset as PresetName | undefined) ?? DEFAULT_SETTINGS.preset;
  return Settings.parse({ ...PRESETS[preset], ...written });
}

/** JSON Schema of the settings, for generated forms (the app's settings window). */
export function settingsJsonSchema(): { properties: Record<string, Record<string, unknown>> } {
  return z.toJSONSchema(Settings) as { properties: Record<string, Record<string, unknown>> };
}

/** The values written in the settings file (not the defaults or the preset). */
export function readSettingsFile(file: string = settingsFile()): Record<string, unknown> {
  try {
    const data: unknown = JSON.parse(readFileSync(file, 'utf8'));
    return typeof data === 'object' && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
