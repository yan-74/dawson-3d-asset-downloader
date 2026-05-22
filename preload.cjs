//USE CJS BECAUSE ELECTRON PRELOAD SCRIPTS DONT SUPPORT ESM
const { contextBridge, ipcRenderer } = require('electron');

//preload script exposes ipcRenderer to renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  selectDownloadDir: () => ipcRenderer.invoke('select-download-dir'),
  downloadFiles: (files, downloadDir, token) => ipcRenderer.invoke('download-files', { files, downloadDir, token }),
});