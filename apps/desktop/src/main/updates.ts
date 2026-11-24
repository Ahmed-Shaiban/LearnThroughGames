import { app } from 'electron';
import electronUpdater from 'electron-updater';

/**
 * Updates from GitHub Releases with electron-updater (issue #76, ADR 0009).
 *
 * - Only the installed app checks (not development runs), a minute after start, then every
 *   6 hours. It contacts GitHub and sends no player data (docs/PRIVACY.md).
 * - The new version downloads in the background. It is installed when the app quits, or
 *   earlier when the player presses "Restart to update" in the main window. It never
 *   restarts by itself, so play is never interrupted.
 * - 0.x releases are GitHub pre-releases, so pre-releases are allowed for now.
 */
export interface UpdateState {
  /** A newer version is downloaded and ready. */
  ready?: string;
}

export function startUpdates(options: {
  log: (message: string) => void;
  onChange: (state: UpdateState) => void;
}): { install: () => void } {
  const { autoUpdater } = electronUpdater;
  const { log } = options;
  if (!app.isPackaged) return { install: () => {} };

  // One short line per event: no stack traces or HTTP headers in the player's log.
  const firstLine = (m: unknown) => String(m).split(/\r?\n/)[0]?.slice(0, 300) ?? '';
  autoUpdater.logger = {
    info: (m: unknown) => log(`update: ${firstLine(m)}`),
    warn: (m: unknown) => log(`update: ${firstLine(m)}`),
    error: () => {}, // reported once below
    debug: () => {},
  };
  autoUpdater.allowPrerelease = true;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', (info) => {
    log(`update: ${info.version} is ready; it installs when the app quits`);
    options.onChange({ ready: info.version });
  });
  // No internet or no release yet is normal: log it once and try again later.
  autoUpdater.on('error', () => {});
  const check = () =>
    void autoUpdater.checkForUpdates().catch((error: unknown) => {
      log(`update check failed (will try again later): ${firstLine(error)}`);
    });
  setTimeout(check, 60_000).unref();
  setInterval(check, 6 * 3_600_000).unref();

  return {
    // Restart now into the new version (only when the player asks).
    install: () => autoUpdater.quitAndInstall(false, true),
  };
}
