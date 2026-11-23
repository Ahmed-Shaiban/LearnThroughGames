import { contextBridge, ipcRenderer } from 'electron';
import { SETTINGS_IPC, type SettingsBridge } from '../shared/settings-bridge.ts';

const bridge: SettingsBridge = {
  status: () => ipcRenderer.invoke(SETTINGS_IPC.status),
  unlock: (pin) => ipcRenderer.invoke(SETTINGS_IPC.unlock, pin),
  setPin: (pin) => ipcRenderer.invoke(SETTINGS_IPC.setPin, pin),
  clearPin: () => ipcRenderer.invoke(SETTINGS_IPC.clearPin),
  load: () => ipcRenderer.invoke(SETTINGS_IPC.load),
  save: (values, removeKeys) => ipcRenderer.invoke(SETTINGS_IPC.save, values, removeKeys),
  choosePack: () => ipcRenderer.invoke(SETTINGS_IPC.choosePack),
  switchProfile: (id) => ipcRenderer.invoke(SETTINGS_IPC.switchProfile, id),
  createProfile: (name) => ipcRenderer.invoke(SETTINGS_IPC.createProfile, name),
  renameProfile: (id, name) => ipcRenderer.invoke(SETTINGS_IPC.renameProfile, id, name),
  saveTemplate: (name, values) => ipcRenderer.invoke(SETTINGS_IPC.saveTemplate, name, values),
  exportTemplate: (id) => ipcRenderer.invoke(SETTINGS_IPC.exportTemplate, id),
  importTemplate: () => ipcRenderer.invoke(SETTINGS_IPC.importTemplate),
};

contextBridge.exposeInMainWorld('gameLearningSettings', bridge);
