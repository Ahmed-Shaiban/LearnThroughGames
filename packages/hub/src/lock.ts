import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { configDir } from '@game-learning/protocol/discovery';

/**
 * Settings lock: a parent or teacher sets a PIN; then the settings, templates, players and the
 * content pack can only be changed after entering it. One lock for the whole PC (otherwise a
 * child could switch to an unlocked player).
 *
 * The PIN is stored only as a salted scrypt hash in <config>/lock.json. This is a soft lock:
 * someone who can edit files on the PC can still change settings.json by hand.
 */
const file = () => join(configDir(), 'lock.json');

export function hasPin(): boolean {
  return existsSync(file());
}

export function setPin(pin: string): void {
  if (!/^\d{4,8}$/.test(pin)) throw new Error('The PIN must be 4 to 8 digits.');
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(pin, salt, 32).toString('hex');
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), `${JSON.stringify({ salt, hash }, null, 2)}\n`);
}

export function checkPin(pin: string): boolean {
  try {
    const { salt, hash } = JSON.parse(readFileSync(file(), 'utf8')) as {
      salt: string;
      hash: string;
    };
    const given = scryptSync(pin, salt, 32);
    const known = Buffer.from(hash, 'hex');
    return known.length === given.length && timingSafeEqual(known, given);
  } catch {
    return false;
  }
}

/** Removes the lock (call only after checkPin). */
export function clearPin(): void {
  rmSync(file(), { force: true });
}
