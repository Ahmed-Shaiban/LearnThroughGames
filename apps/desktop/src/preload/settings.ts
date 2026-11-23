import { contextBridge, ipcRenderer } from 'electron';
import { SETTINGS_IPC, type SettingsBridge } from '../shared/settings-bridge.ts';

const bridge: SettingsBridge = {
  load: () => ipcRenderer.invoke(SETTINGS_IPC.load),
  save: (values, removeKeys) => ipcRenderer.invoke(SETTINGS_IPC.save, values, removeKeys),
  choosePack: () => ipcRenderer.invoke(SETTINGS_IPC.choosePack),
  switchProfile: (id) => ipcRenderer.invoke(SETTINGS_IPC.switchProfile, id),
  createProfile: (name) => ipcRenderer.invoke(SETTINGS_IPC.createProfile, name),
  renameProfile: (id, name) => ipcRenderer.invoke(SETTINGS_IPC.renameProfile, id, name),
};

contextBridge.exposeInMainWorld('gameLearningSettings', bridge);
