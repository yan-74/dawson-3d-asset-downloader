const {app, BrowserWindow, session} = require("electron");
const { spawn } = require('child_process');
const path = require('path');

//load dotenv
require('dotenv').config({ path: path.join(__dirname, 'server', '.env') });

let mainWindow;
let serverProcess;


function createWindow(){
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    }
  })

  const port = process.env.PORT || '3000';
  const startUrl = `http://localhost:${port}`;

  mainWindow.loadURL(startUrl);

  mainWindow.on('closed', function(){
    mainWindow = null
  })

  mainWindow.webContents.session.webRequest.onBeforeSendHeaders(
    (details, callback) => {
      callback({ requestHeaders: { Origin: '*', ...details.requestHeaders } });
    },
  );

  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        'Access-Control-Allow-Origin': ['*'],
        ...details.responseHeaders,
      },
    });
  });
}

//BEWARE: AI GENERATED CODE BELOW!
app.on('ready', () => {
  // get the path of the server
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
  setTimeout(createWindow, 2000); 
})

app.on('window-all-closed', function (){
  if (process.platform !== 'darwin'){
    app.quit()
  } 
})

app.on('will-quit', () => {
  // Ensure the server process is killed when the app quits
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
});

app.on('activate', function (){
  if (mainWindow === null){ 
    createWindow()
  }
})