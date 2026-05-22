import { contextBridge, ipcRenderer } from 'electron';

//preload script exposes ipcRenderer to renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  selectDownloadDir: () => ipcRenderer.invoke('select-download-dir'),
  downloadFiles: (files) => ipcRenderer.invoke('download-files', { files }),
});