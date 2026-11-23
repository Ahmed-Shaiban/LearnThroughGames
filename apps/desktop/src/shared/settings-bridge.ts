/** What the settings window gets from the main process. */
export interface SettingsData {
  /** JSON Schema of the settings (generated from the zod schema: the form follows it). */
  schema: {
    properties: Record<
      string,
      {
        type?: string;
        enum?: string[];
        minimum?: number;
        maximum?: number;
        default?: unknown;
      }
    >;
  };
  /** Values in effect now (defaults → preset → file). */
  effective: Record<string, unknown>;
  /** Values written in the profile's settings file. */
  written: Record<string, unknown>;
  presets: Record<string, Record<string, unknown>>;
  profiles: { active: string; profiles: { id: string; name: string }[] };
  /** UI language (the studied pack's language). */
  language: string;
}

/** window.gameLearningSettings in the settings window. */
export interface SettingsBridge {
  load(): Promise<SettingsData>;
  /** Saves values (merged into the file) and restarts the app so they apply. */
  save(values: Record<string, unknown>, removeKeys: string[]): Promise<void>;
  choosePack(): Promise<string | undefined>;
  switchProfile(id: string): Promise<void>;
  createProfile(name: string): Promise<void>;
  renameProfile(id: string, name: string): Promise<void>;
}

export const SETTINGS_IPC = {
  load: 'gl:settings:load',
  save: 'gl:settings:save',
  choosePack: 'gl:settings:choose-pack',
  switchProfile: 'gl:profiles:switch',
  createProfile: 'gl:profiles:create',
  renameProfile: 'gl:profiles:rename',
} as const;
