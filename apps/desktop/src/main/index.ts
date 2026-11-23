import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  activeProfile,
  createHub,
  createProfile,
  lanAddress,
  loadSettings,
  PhoneGateway,
  PRESET_NAMES,
  PRESETS,
  type PresetName,
  packReport,
  readProfiles,
  readSettingsFile,
  renameProfile,
  reportHtml,
  type Settings,
  setActiveProfile,
  settingsFile,
  settingsJsonSchema,
} from '@game-learning/hub';
import { type Answer, HubToClient, PROTOCOL_VERSION } from '@game-learning/protocol';
import { configDir, DEFAULT_PORT } from '@game-learning/protocol/discovery';
import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  shell,
  Tray,
} from 'electron';
import QRCode from 'qrcode';
import WebSocket from 'ws';
import { IPC } from '../shared/bridge.ts';
import { SETTINGS_IPC } from '../shared/settings-bridge.ts';

/** Log file for play-tests: %APPDATA%/game-learning/logs/app.log (restarted when over 1 MB). */
const logFile = join(configDir(), 'logs', 'app.log');
try {
  mkdirSync(dirname(logFile), { recursive: true });
  if (existsSync(logFile) && statSync(logFile).size > 1_000_000) writeFileSync(logFile, '');
} catch {
  // Logging to a file is a convenience; the app works without it.
}

const log = (message: string) => {
  const line = `[${new Date().toLocaleString()}] ${message}`;
  console.log(line);
  try {
    appendFileSync(logFile, `${line}\n`);
  } catch {
    // ignore
  }
};

/** Where bundled files live: next to the sources in development, in resources/ when installed. */
const resourcesDir = app.isPackaged
  ? process.resourcesPath
  : resolve(app.getAppPath(), 'resources');
const bundledPack = app.isPackaged
  ? join(process.resourcesPath, 'packs', 'solar-system')
  : resolve(app.getAppPath(), '../../content/examples/solar-system');

if (!app.requestSingleInstanceLock()) app.quit();

/**
 * Which content pack to study: --pack=<dir>, then GL_PACK, then settings.json, then a default
 * (in development the maintainer's private pack if present; otherwise the bundled example).
 */
function packDir(settings: Settings): string {
  const arg = process.argv.find((a) => a.startsWith('--pack='));
  if (arg) return resolve(arg.slice('--pack='.length));
  if (process.env.GL_PACK) return resolve(process.env.GL_PACK);
  if (settings.packDir) return settings.packDir;
  if (!app.isPackaged) {
    const privatePack = resolve(app.getAppPath(), '../../content/private/yemen-g4-science-1');
    if (existsSync(privatePack)) return privatePack;
  }
  return bundledPack;
}

const isPack = (dir: string) => existsSync(join(dir, 'pack.json'));

/** Saves one setting without touching the others (the player may have edited the file). */
function saveSetting(key: string, value: unknown, remove: string[] = []) {
  const file = settingsFile();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  } catch {
    // Missing or broken file: start fresh.
  }
  for (const k of remove) delete data[k];
  data[key] = value;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

const PRESET_LABELS: Record<PresetName, string> = {
  gentle: 'Gentle (default)',
  student: 'Student',
  challenge: 'Challenge',
  hardcore: 'Hardcore',
};

/** Switches preset; clears the values presets control so the new preset takes effect. */
function choosePreset(name: PresetName) {
  const controlled = [...new Set(Object.values(PRESETS).flatMap((p) => Object.keys(p)))];
  saveSetting('preset', name, controlled);
  log(`preset chosen: ${name}; restarting`);
  app.relaunch();
  app.exit(0);
}

async function choosePack() {
  const result = await dialog.showOpenDialog({
    title: 'Choose a content pack folder (it contains pack.json)',
    properties: ['openDirectory'],
  });
  const dir = result.filePaths[0];
  if (result.canceled || !dir) return;
  if (!isPack(dir)) {
    dialog.showErrorBox('Not a content pack', `There is no pack.json in:\n${dir}`);
    return;
  }
  saveSetting('packDir', dir);
  log(`pack chosen: ${dir}; restarting`);
  app.relaunch();
  app.exit(0);
}

let tray: Tray | undefined;
let toggleXp = () => {};
let openReport = () => {};
let reportWindow: BrowserWindow | undefined;

/** "My progress": the report of the pack being studied, in a normal window (no scripts). */
async function showReport(running: Awaited<ReturnType<typeof createHub>>) {
  running.flushProgress();
  const report = await packReport(running.packDir);
  const html = reportHtml(report, {
    title: running.manifest.title,
    language: running.manifest.language,
  });
  if (!reportWindow || reportWindow.isDestroyed()) {
    reportWindow = new BrowserWindow({
      width: 900,
      height: 720,
      autoHideMenuBar: true,
      backgroundColor: '#14161c',
      webPreferences: { sandbox: true, contextIsolation: true, javascript: false },
    });
  }
  await reportWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  reportWindow.show();
  reportWindow.focus();
}

function restart(reason: string) {
  log(`${reason}; restarting`);
  app.relaunch();
  app.exit(0);
}

let settingsWindow: BrowserWindow | undefined;
let phones: PhoneGateway | undefined;
let phoneWindow: BrowserWindow | undefined;

const PHONE_TEXT = {
  ar: {
    title: 'توصيل هاتف',
    steps: [
      'وصّل الهاتف بنفس شبكة الواي فاي التي عليها هذا الحاسوب.',
      'امسح الرمز بكاميرا الهاتف وافتح الرابط.',
      'ستظهر الأسئلة على الهاتف أيضاً، ويمكن الإجابة منه.',
    ],
    valid: 'الرمز صالح لمرة واحدة لمدة 5 دقائق.',
    firewall: 'إذا سأل ويندوز عن الجدار الناري، اسمح بالشبكات الخاصة فقط.',
    noWifi: 'لم أجد شبكة منزلية على هذا الحاسوب. اتصل بالواي فاي ثم حاول مرة أخرى.',
  },
  en: {
    title: 'Connect a phone',
    steps: [
      'Put the phone on the same Wi-Fi as this PC.',
      "Scan the code with the phone's camera and open the link.",
      'Questions then also appear on the phone, and you can answer there.',
    ],
    valid: 'The code works once, for 5 minutes.',
    firewall: 'If Windows asks about the firewall, allow private networks only.',
    noWifi: 'This PC is not on a home network. Connect to Wi-Fi and try again.',
  },
};

/** "Connect a phone": starts the phone gateway if needed and shows a one-time QR code. */
async function connectPhone(language: string) {
  const text = PHONE_TEXT[language.startsWith('ar') ? 'ar' : 'en'];
  const address = lanAddress();
  if (!phones) return;
  if (!address) {
    dialog.showErrorBox(text.title, text.noWifi);
    return;
  }
  await phones.start();
  const url = phones.pairingUrl(phones.newPairingCode(), address);
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 320 });
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const dir = language.startsWith('ar') ? 'rtl' : 'ltr';
  const html = `<!doctype html><html dir="${dir}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>${esc(text.title)}</title><style>body{font-family:system-ui,'Segoe UI',Tahoma,sans-serif;background:#14161c;color:#eef0f4;margin:20px;text-align:center}
img{background:#fff;padding:10px;border-radius:12px}ol{text-align:start;line-height:1.7}small{color:#a7adbb;display:block;margin-top:6px;word-break:break-all}</style></head>
<body><h2>${esc(text.title)}</h2><img src="${qr}" alt="QR"><small>${esc(url)}</small>
<ol>${text.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><small>${esc(text.valid)}</small><small>${esc(text.firewall)}</small></body></html>`;
  if (!phoneWindow || phoneWindow.isDestroyed()) {
    phoneWindow = new BrowserWindow({
      width: 460,
      height: 720,
      autoHideMenuBar: true,
      backgroundColor: '#14161c',
      webPreferences: { sandbox: true, contextIsolation: true, javascript: false },
    });
  }
  await phoneWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  phoneWindow.show();
}

/** The settings window: a form generated from the settings schema, plus players (profiles). */
function openSettings(language: string) {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }
  settingsWindow = new BrowserWindow({
    width: 820,
    height: 860,
    autoHideMenuBar: true,
    backgroundColor: '#14161c',
    title: 'Game Learning: Settings',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/settings.cjs'),
      contextIsolation: true,
      sandbox: true,
    },
  });
  settingsLanguage = language;
  if (process.env.ELECTRON_RENDERER_URL) {
    void settingsWindow.loadURL(`${process.env.ELECTRON_RENDERER_URL}/settings.html`);
  } else {
    void settingsWindow.loadFile(join(import.meta.dirname, '../renderer/settings.html'));
  }
}

let settingsLanguage = 'en';

function registerSettingsHandlers() {
  ipcMain.handle(SETTINGS_IPC.load, () => ({
    schema: settingsJsonSchema(),
    effective: loadSettings(undefined, log),
    written: readSettingsFile(),
    presets: PRESETS,
    profiles: readProfiles(),
    language: settingsLanguage,
  }));
  ipcMain.handle(SETTINGS_IPC.save, (_e, values: Record<string, unknown>, removeKeys: string[]) => {
    const file = settingsFile();
    const data = readSettingsFile(file);
    for (const key of removeKeys) delete data[key];
    Object.assign(data, values);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
    restart('settings saved');
  });
  ipcMain.handle(SETTINGS_IPC.choosePack, async () => {
    const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
    const dir = result.filePaths[0];
    if (result.canceled || !dir) return undefined;
    if (!isPack(dir)) {
      dialog.showErrorBox('Not a content pack', `There is no pack.json in:\n${dir}`);
      return undefined;
    }
    return dir;
  });
  ipcMain.handle(SETTINGS_IPC.switchProfile, (_e, id: string) => {
    setActiveProfile(id);
    restart(`player switched to ${id}`);
  });
  ipcMain.handle(SETTINGS_IPC.createProfile, (_e, name: string) => {
    const profile = createProfile(name, true);
    restart(`new player ${profile.id}`);
  });
  ipcMain.handle(SETTINGS_IPC.renameProfile, (_e, id: string, name: string) =>
    renameProfile(id, name),
  );
}

function createTray(packTitle: string, preset: PresetName, language: string) {
  tray = new Tray(nativeImage.createFromPath(join(resourcesDir, 'tray.png')));
  const profiles = readProfiles();
  const player = activeProfile().name;
  tray.setToolTip(`Game Learning: ${packTitle} (${player})`);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: `Game Learning ${app.getVersion()}`, enabled: false },
      { label: `Studying: ${packTitle}`, enabled: false },
      { type: 'separator' },
      { label: 'My progress…', click: () => openReport() },
      { label: 'Settings…', click: () => openSettings(language) },
      {
        label: 'Phone as answer pad',
        submenu: [
          { label: 'Connect a phone…', click: () => void connectPhone(language) },
          {
            label: 'Forget all phones',
            enabled: (phones?.pairedPhones ?? 0) > 0,
            click: () =>
              void phones
                ?.forgetAll()
                .then(() => phones?.stop())
                .then(() => log('phones forgotten')),
          },
        ],
      },
      {
        label: `Player: ${player}`,
        submenu: [
          ...profiles.profiles.map((p) => ({
            label: p.name,
            type: 'radio' as const,
            checked: p.id === profiles.active,
            click: () => {
              if (p.id !== profiles.active) {
                setActiveProfile(p.id);
                restart(`player switched to ${p.id}`);
              }
            },
          })),
          { type: 'separator' as const },
          { label: 'Add or rename players…', click: () => openSettings(language) },
        ],
      },
      { label: 'Choose content pack…', click: () => void choosePack() },
      {
        label: 'Preset',
        submenu: PRESET_NAMES.map((name) => ({
          label: PRESET_LABELS[name],
          type: 'radio' as const,
          checked: name === preset,
          click: () => {
            if (name !== preset) choosePreset(name);
          },
        })),
      },
      { label: 'Open settings file (advanced)', click: () => void shell.openPath(settingsFile()) },
      { label: 'Open log', click: () => void shell.openPath(logFile) },
      { type: 'separator' },
      { label: 'Hide / show XP badge (Ctrl+Shift+H)', click: () => toggleXp() },
      { label: 'Quit (Ctrl+Shift+Q)', click: () => app.quit() },
    ]),
  );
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

// Up to 6: ordering questions can have six items.
const ANSWER_KEYS = ['1', '2', '3', '4', '5', '6'];
let typing = false;

/**
 * Typed answers need real keyboard focus. The overlay is normally unfocusable so it never
 * steals the game's keys; while the player types, it takes focus and the number hotkeys pause.
 */
function setKeyboard(overlay: BrowserWindow, on: boolean) {
  typing = on;
  overlay.setFocusable(on);
  if (on) {
    for (const key of ANSWER_KEYS) globalShortcut.unregister(key);
    overlay.focus();
  } else {
    overlay.blur();
  }
}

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
    if (interactive && !typing && !globalShortcut.isRegistered(key)) {
      // Number keys answer while a card is shown, so the player never has to leave the controller/keyboard.
      globalShortcut.register(key, () => overlay.webContents.send(IPC.hotkey, Number(key)));
    } else if (!interactive && globalShortcut.isRegistered(key)) {
      globalShortcut.unregister(key);
    }
  }
}

app.whenReady().then(async () => {
  log(`Game Learning ${app.getVersion()} starting`);
  const settings = loadSettings(undefined, log);
  let pack = packDir(settings);
  if (!isPack(pack)) {
    dialog.showErrorBox(
      'Content pack not found',
      `No pack.json in:\n${pack}\n\nUsing the example pack instead. Choose your pack from the tray icon.`,
    );
    pack = bundledPack;
  }
  log(`studying pack: ${pack}`);
  const hubOptions = {
    packDir: pack,
    cooldownSeconds: settings.cooldownSeconds,
    currencyReward: settings.currencyReward,
    rewardsInGame: settings.rewardsInGame,
    voice: settings.voice,
    inGameQuestions: settings.questionScreen === 'game',
    triggers: {
      askOnDeath: settings.askOnDeath,
      askAtBench: settings.askAtBench,
      askOnNewArea: settings.askOnNewArea,
      askBeforeBoss: settings.askBeforeBoss,
      askEveryMinutes: settings.askEveryMinutes,
    },
    log,
  };
  let running: Awaited<ReturnType<typeof createHub>>;
  try {
    running = await startHub(hubOptions);
  } catch (error) {
    // A broken pack must not leave the player with nothing: explain, then use the example.
    log(`could not open the pack: ${String(error)}`);
    dialog.showErrorBox(
      'Could not open the content pack',
      `${String(error).slice(0, 600)}\n\nUsing the example pack instead.`,
    );
    running = await startHub({ ...hubOptions, packDir: bundledPack });
  }
  openReport = () =>
    void showReport(running).catch((error) => {
      log(`report failed: ${String(error)}`);
      dialog.showErrorBox('Could not show progress', String(error).slice(0, 600));
    });
  registerSettingsHandlers();
  // Phones: off until the player connects one; on at start if a phone was paired before.
  phones = new PhoneGateway({ hub: running.hub, log });
  if (phones.pairedPhones > 0) {
    await phones.start().catch((error) => log(`phones: could not start (${String(error)})`));
  }
  createTray(running.manifest.title, settings.preset, running.manifest.language);

  const overlay = createOverlay();
  overlay.webContents.once('did-finish-load', () => {
    overlay.webContents.send(IPC.xpBadge, settings.xpBadge);
    connectClient(running.hub.port, running.hub.token, overlay);
  });
  ipcMain.on(IPC.interactive, (_e, interactive: boolean) => setInteractive(overlay, interactive));
  ipcMain.on(IPC.keyboard, (_e, on: boolean) => setKeyboard(overlay, on));
  globalShortcut.register('CommandOrControl+Shift+Q', () => app.quit());
  toggleXp = () => overlay.webContents.send(IPC.toggleXpBadge);
  globalShortcut.register('CommandOrControl+Shift+H', () => toggleXp());
  log('overlay ready. Ctrl+Shift+Q quits, Ctrl+Shift+H hides or shows the XP badge.');

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    void running.stop();
  });
});

app.on('window-all-closed', () => app.quit());

type StartOptions = Omit<Parameters<typeof createHub>[0], 'port'>;

/** Starts the hub on the usual port, or on a free one if another program uses it. */
async function startHub(options: StartOptions) {
  try {
    return await createHub({ ...options, port: DEFAULT_PORT });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error;
    log(`port ${DEFAULT_PORT} is busy; using a free port`);
    return createHub({ ...options, port: 0 });
  }
}
