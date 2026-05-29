import {app, BrowserWindow, session, ipcMain, dialog} from 'electron';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';
import dotenv from 'dotenv';

import { startServer, stopServer } from './server/bin/www';

//create __dirname for ES modules
const __dirname = path.dirname(fileURLToPath(import.meta.url));

//load dotenv
dotenv.config({ path: path.join(__dirname, 'server', '.env') });

const PORT = process.env.PORT || 3000;
let mainWindow;

// Opens a native OS folder picker dialog and returns the selected path.
// Returns null if the user cancels without selecting a folder.
ipcMain.handle('select-download-dir', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  return result.canceled ? null : result.filePaths[0];
});

// Forwards the batch download request to the local Express server which writes files to disk directly
ipcMain.handle('download-files', async (event, { files, downloadDir, token }) => {
  const result = await fetch(`http://localhost:${PORT}/api/v1/attachments/download/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify({ files, downloadDir })
  });
  return result.json();
});

function createWindow(){
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      //pass preload to renderer process for secure ipc communication
      preload: path.join(__dirname, 'preload.cjs')
    },
    icon: path.join(__dirname, 'assets', 'icon.png')
  })
  
  const startUrl = `http://localhost:${PORT}`;
  mainWindow.loadURL(startUrl);
  mainWindow.on('closed', function(){
    mainWindow = null
  })

}

//BEWARE: AI GENERATED CODE BELOW!
app.on('ready', async () => {
  try{
    await startServer(PORT);
    createWindow();
  } catch (err){
    console.error('Failed to start server:', err);
    app.quit();
  }
});

app.on('window-all-closed', function (){
  if (process.platform !== 'darwin'){
    app.quit()
  } 
})

app.on('will-quit', async (event) => {
  event.preventDefault(); // hold quit until cleanup isdone
  await stopServer();
  app.exit(0);
});

app.on('activate', function (){
  if (mainWindow === null){ 
    createWindow()
  }
})