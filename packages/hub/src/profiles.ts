import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { configDir } from '@game-learning/protocol/discovery';
import { z } from 'zod';

/**
 * Profiles: several people on one PC (two brothers, a parent and a child), each with their own
 * settings and progress. The "default" profile keeps the original paths, so nothing moves:
 *   default:   <config>/settings.json,                 <config>/progress/
 *   others:    <config>/profiles/<id>/settings.json,   <config>/profiles/<id>/progress/
 */
export const Profile = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(40),
});
export type Profile = z.infer<typeof Profile>;

const ProfilesFile = z.object({
  active: z.string(),
  profiles: z.array(Profile),
});
type ProfilesFile = z.infer<typeof ProfilesFile>;

export const DEFAULT_PROFILE: Profile = { id: 'default', name: 'Player 1' };

const profilesFile = () => join(configDir(), 'profiles.json');

export function readProfiles(): ProfilesFile {
  try {
    const parsed = ProfilesFile.safeParse(JSON.parse(readFileSync(profilesFile(), 'utf8')));
    if (parsed.success && parsed.data.profiles.some((p) => p.id === parsed.data.active)) {
      return parsed.data;
    }
  } catch {
    // No file yet: one default profile.
  }
  return { active: DEFAULT_PROFILE.id, profiles: [DEFAULT_PROFILE] };
}

function writeProfiles(data: ProfilesFile) {
  mkdirSync(dirname(profilesFile()), { recursive: true });
  writeFileSync(profilesFile(), `${JSON.stringify(data, null, 2)}\n`);
}

export function activeProfile(): Profile {
  const data = readProfiles();
  return data.profiles.find((p) => p.id === data.active) ?? DEFAULT_PROFILE;
}

/** Folder for a profile's files (settings.json, progress/). */
export function profileDir(id: string = activeProfile().id): string {
  return id === DEFAULT_PROFILE.id ? configDir() : join(configDir(), 'profiles', id);
}

export function setActiveProfile(id: string): void {
  const data = readProfiles();
  if (!data.profiles.some((p) => p.id === id)) throw new Error(`No profile "${id}"`);
  writeProfiles({ ...data, active: id });
}

/** Adds a profile (and makes it active when `activate`). Returns it. */
export function createProfile(name: string, activate = false): Profile {
  const data = readProfiles();
  const clean = name.trim().slice(0, 40) || 'Player';
  const base = clean
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  let id = base || 'player';
  for (let n = 2; data.profiles.some((p) => p.id === id); n++) id = `${base || 'player'}-${n}`;
  const profile = { id, name: clean };
  writeProfiles({ active: activate ? id : data.active, profiles: [...data.profiles, profile] });
  mkdirSync(profileDir(id), { recursive: true });
  return profile;
}

export function renameProfile(id: string, name: string): void {
  const data = readProfiles();
  writeProfiles({
    ...data,
    profiles: data.profiles.map((p) =>
      p.id === id ? { ...p, name: name.trim().slice(0, 40) || p.name } : p,
    ),
  });
}

export const hasProfilesFile = () => existsSync(profilesFile());
