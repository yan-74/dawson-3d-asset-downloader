import {app, BrowserWindow, session} from 'electron';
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


function createWindow(){
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    }
  })
  
  const startUrl = `http://localhost:${PORT}`;
  mainWindow.loadURL(startUrl);
  mainWindow.on('closed', function(){
    mainWindow = null
  })

}

//BEWARE: AI GENERATED CODE BELOW!
app.on('ready', async () => {
  /* get the path of the server
  const serverPath = path.join(__dirname, 'server', 'bin', 'www');

  // create subprocess to handle running express server
  serverProcess = spawn('node', [serverPath], {
    env: { ...process.env } // Pass the environment variables
  });

  // Log server output for debugging
  serverProcess.stdout.on('data', (data) => {
    console.log(`Server: ${data}`);
  });
  serverProcess.stderr.on('data', (data) => {
    console.error(`Server Error: ${data}`);
  });

  // give the server a moment to start up before loading the URL
  // TODO: find a more robust solution, maybe have some kind of listener
  setTimeout(createWindow, 2000);*/
  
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
  /* Ensure the server process is killed when the app quits
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }*/
  event.preventDefault(); // hold quit until cleanup isdone
  await stopServer();
  app.exit(0);
});

app.on('activate', function (){
  if (mainWindow === null){ 
    createWindow()
  }
})