import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHub, loadSettings, type Settings } from '@game-learning/hub';
import { type Answer, HubToClient, PROTOCOL_VERSION } from '@game-learning/protocol';
import { DEFAULT_PORT } from '@game-learning/protocol/discovery';
import { app, BrowserWindow, globalShortcut, ipcMain, screen } from 'electron';
import WebSocket from 'ws';
import { IPC } from '../shared/bridge.ts';

const log = (message: string) => console.log(`[${new Date().toLocaleTimeString()}] ${message}`);

if (!app.requestSingleInstanceLock()) app.quit();

/** Which content pack to study: --pack=<dir>, then GL_PACK, then settings.json, then the dev default. */
function packDir(settings: Settings): string {
  const arg = process.argv.find((a) => a.startsWith('--pack='));
  if (arg) return resolve(arg.slice('--pack='.length));
  if (process.env.GL_PACK) return resolve(process.env.GL_PACK);
  if (settings.packDir) return settings.packDir;
  // Development default: the maintainer's private pack if present, otherwise the public sample.
  const privatePack = resolve(app.getAppPath(), '../../content/private/yemen-g4-science-1');
  return existsSync(privatePack)
    ? privatePack
    : resolve(app.getAppPath(), '../../content/examples/solar-system');
}

function createOverlay(): BrowserWindow {
  const { bounds } = screen.getPrimaryDisplay();
  const win = new BrowserWindow({
    ...bounds,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: false, // never steal keyboard focus from the game
    alwaysOnTop: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      // Questions are read aloud as soon as they appear, without a click first.
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL);
  else void win.loadFile(join(import.meta.dirname, '../renderer/index.html'));
  return win;
}

/** The overlay is one ordinary protocol client of the hub, exactly like a phone UI would be. */
function connectClient(port: number, token: string, overlay: BrowserWindow) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/`);
  socket.on('open', () =>
    socket.send(
      JSON.stringify({
        type: 'hello',
        protocol: PROTOCOL_VERSION,
        role: 'client',
        token,
        client: { id: 'desktop-overlay', name: 'Desktop overlay', version: app.getVersion() },
      }),
    ),
  );
  socket.on('message', (raw) => {
    const message = HubToClient.safeParse(JSON.parse(String(raw)));
    if (message.success) overlay.webContents.send(IPC.message, message.data);
  });
  ipcMain.on(IPC.answer, (_e, challengeId: string, answer: Answer) =>
    socket.send(JSON.stringify({ type: 'answer', challengeId, answer })),
  );
  ipcMain.on(IPC.dismiss, (_e, challengeId: string) =>
    socket.send(JSON.stringify({ type: 'dismiss', challengeId })),
  );
  return socket;
}

const ANSWER_KEYS = ['1', '2', '3', '4'];

let keepOnTop: NodeJS.Timeout | undefined;

/** Games and other apps can push the overlay back; put it on top again, without taking focus. */
function bringToFront(overlay: BrowserWindow) {
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.moveTop();
  if (!overlay.isVisible()) overlay.showInactive();
}

function setInteractive(overlay: BrowserWindow, interactive: boolean) {
  overlay.setIgnoreMouseEvents(!interactive, { forward: true });
  clearInterval(keepOnTop);
  keepOnTop = undefined;
  if (interactive) {
    bringToFront(overlay);
    keepOnTop = setInterval(() => bringToFront(overlay), 1000);
  }
  for (const key of ANSWER_KEYS) {
    if (interactive && !globalShortcut.isRegistered(key)) {
      // Number keys answer while a card is shown, so the player never has to leave the controller/keyboard.
      globalShortcut.register(key, () => overlay.webContents.send(IPC.hotkey, Number(key)));
    } else if (!interactive && globalShortcut.isRegistered(key)) {
      globalShortcut.unregister(key);
    }
  }
}

app.whenReady().then(async () => {
  const settings = loadSettings(undefined, log);
  const pack = packDir(settings);
  log(`studying pack: ${pack}`);
  const hubOptions = {
    packDir: pack,
    cooldownSeconds: settings.cooldownSeconds,
    currencyReward: settings.currencyReward,
    rewardsInGame: settings.rewardsInGame,
    voice: settings.voice,
    log,
  };
  let running: Awaited<ReturnType<typeof createHub>>;
  try {
    running = await createHub({ ...hubOptions, port: DEFAULT_PORT });
  } catch (error) {
    log(`port ${DEFAULT_PORT} busy or pack invalid (${String(error)}); trying a free port`);
    running = await createHub({ ...hubOptions, port: 0 });
  }

  const overlay = createOverlay();
  overlay.webContents.once('did-finish-load', () => {
    overlay.webContents.send(IPC.xpBadge, settings.xpBadge);
    connectClient(running.hub.port, running.hub.token, overlay);
  });
  ipcMain.on(IPC.interactive, (_e, interactive: boolean) => setInteractive(overlay, interactive));
  globalShortcut.register('CommandOrControl+Shift+Q', () => app.quit());
  globalShortcut.register('CommandOrControl+Shift+H', () =>
    overlay.webContents.send(IPC.toggleXpBadge),
  );
  log('overlay ready. Ctrl+Shift+Q quits, Ctrl+Shift+H hides or shows the XP badge.');

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    void running.stop();
  });
});

app.on('window-all-closed', () => app.quit());
