# 3D-Animation-Pipeline-Project

**Team: Yan Chi Ng & Shuyuan Yin**

A tool for the 3D Animation department to filter and download files and student projects from Shotgrid in an organised manner. 

## Features
- Bulk download of all versions per shot/asset
- Automatic folder structuring
- Filtering (latest version only, approved versions, etc.) WIP
- Search functionality for projects and assets WIP
- Desktop packaging (Electron or Tauri) WIP

## Tech Stack

### Backend
- Node.js
- Express

### API
- Autodesk Flow ShotGrid REST API
- ResourceSpace (WIP)

### Frontend
- React (Vite)

## Running the project

### ENV Setup
- **Before doing anything**, some enviroment variables are required
- Copy the file `.env.example` from `/server` to the root of the project
- Configure the environment variables inside the file
#### Environment Variables
- `SG_URL`: URL of the Autodesk Flow/Shotgrid site. Leave this as is, unless if the 3D staff decide to move their site.
- `HMAC_SECRET`: String used in HMAC encryption of username, used for generating UID for authentication.
- `PORT`: Port on which the server will be hosted on. By default, defaults to 3000.

### Developpment 
#### Installing Node dependencies for frontend and backend
- From root, run the following command
```sh
npm run setup
```
#### Running just fronted
- Inside root directory, run
```sh
npm run client
```
#### Running just backend
- Inside root directory, run
```sh
npm run server
```
#### Running both frontend and backend
- To run both the server and frontend simultaneously during development, the package [concurrently](https://www.npmjs.com/package/concurrently), a tool that executes multiple commands at once, is used. 
- It is required for commands such as `npm run dev`
- Inside the root project directory, run the following command to download concurrently:
```sh
npm install
```

- To start the project in development, run the following command
```sh
npm run dev
```

- To start the project for production, run the following command to build the frontend and start the server
```sh
npm run start
```

## Packaging using Electron
The project has integration with Electron, allowing it to packaged as an installer

To package the app, first install dependencies in root of the directory with `npm install`, next build the React frontend with this command
```sh
npm run build
```

Once that is done, run the following command
```sh
npm run electron:build
```

To just test if the electron app is working, run the following command
```sh
npm run electron:start
```

Once you packaged the app, please place a file called `.env` in the same directory as the executable (ie where the app was installed or where you are launching the portable version of the app from)

The `.env` should contain the following content:

```
SG_URL=https://dawsonsite.shotgunstudio.com/api/v1
HMAC_SECRET="0P8ZbS!*Zd0ioM5%"
PORT=3000
```
## All `npm` commands inside root

Install all node dependencies in both frontend and backend
```sh
npm run setup-dev
```
Shorthand for `npm setup-dev`
```sh
npm run setup
``` 

Install non-dev node dependencies in both frontend and backend
```sh
npm run setup-prod
``` 

Generate the `dist` folder in the frontend React-Vite app (included in `npm run start`)
```sh
npm run build
```

Start the app in production mode (ie build and serve the compiled React app with Express)
```sh
npm run start
```

Start the backend only for development
```sh
npm run server
```

Start the frontend only for development
```sh
npm run client
``` 

Start both the frontend and backend for development, requires `npm install` to be run inside root first for dependencies
```sh
npm run dev
``` 

Build Electron application (note: must have run `npm install` in root and `npm run build` first)
```sh
npm run electron:build
```

Run project as an Electron app (note: must have run `npm install` in root first)
```sh
npm run electron:start
```

## Style and Linting
- The project uses ESLint to enforce proper syntax and style
- Prettier is also used along with plugins that allows it to run with eslint, however integration with eslint has been disabled to avoid distractions
    - To re-enable it, uncomment line 6 and 22 to 25 inside `./client/eslint.config.js`
- To lint with prettier, run
```sh
npx prettier . --write
```