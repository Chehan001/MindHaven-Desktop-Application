const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  insertMoodLog: (log) => ipcRenderer.invoke('db/insertMoodLog', log),
  getRecentMood: (limit) => ipcRenderer.invoke('db/getRecentMood', limit),
  getUserDataPath: () => ipcRenderer.invoke('app/getUserDataPath') // optionally
});
