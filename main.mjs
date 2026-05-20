import {app, BrowserWindow, session} from 'electron';
import { fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Load .env from the same directory as the executable.
// Note: electron-builder "portable" runs from a temp extraction dir, but
// provides PORTABLE_EXECUTABLE_DIR pointing at the launcher location.
const candidateEnvDirs = app.isPackaged
  ? [
      process.env.PORTABLE_EXECUTABLE_DIR,
      process.argv?.[0] ? path.dirname(process.argv[0]) : undefined,
      path.dirname(process.execPath),
      process.cwd(),
    ]
  : [process.cwd(), process.argv?.[0] ? path.dirname(process.argv[0]) : undefined];

const candidateEnvPaths = candidateEnvDirs
  .filter(Boolean)
  .map((dir) => path.join(dir, '.env'));

const envPath = candidateEnvPaths.find((p) => fs.existsSync(p));
if (envPath) {
  dotenv.config({ path: envPath });
} else {
  console.warn('No .env file found. Checked:', candidateEnvPaths);
}

//create __dirname for ES modules
const __dirname = path.dirname(fileURLToPath(import.meta.url));



const PORT = process.env.PORT || 3000;
let mainWindow;
let stopServer;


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
    const server = await import('./server/bin/www');
    stopServer = server.stopServer;
    await server.startServer(PORT);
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
  if (typeof stopServer === 'function') {
    await stopServer();
  }
  app.exit(0);
});

app.on('activate', function (){
  if (mainWindow === null){ 
    createWindow()
  }
})