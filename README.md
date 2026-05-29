# 3D-Animation-Pipeline-Project

**Team: Yan Chi Ng & Shuyuan Yin**

A tool for the 3D Animation department to filter and download files and student projects from Flow/Shotgrid in an organised manner. 

## Features
- Project downloads:
    - Bulk zip downloads with folders structured by student name and file type
    - Sequential downloads to save each file one-by-one
- File downloads:
    - Individual file downloads from the assets view
    - Multi-select downloads as a named zip or sequential files
- Filter and sort projects/files by name, creator, upload date, playlist, tags, file type, and more
- Thumbnail view for projects/assets when preview images are available
- Electron desktop packaging with installer support
- Swagger API documentation at `/api/docs`

## Tech Stack

### Backend
- Node.js
- Express

### API
- Autodesk Flow ShotGrid REST API
- ResourceSpace (WIP)

### Frontend
- React (Vite)

### Desktop
- Electron

## Running the project

### Quick Start (Install the Desktop App)
1. Run the provided installer `.exe`.
2. Launch the app from the Start Menu/desktop shortcut.
3. Sign in with your ShotGrid credentials.

### App Setup
- From the project root, install dependencies:
```sh
npm run setup
```
- Start the app in development (frontend + backend):
```sh
npm run dev
```
- Start the app for production (builds frontend, serves via backend):
```sh
npm run start
```

### Development Commands
- Run frontend only:
```sh
npm run client
```
- Run backend only:
```sh
npm run server
```

#### API Documentation (Swagger)
- Start the backend (via `npm run server` or `npm run dev`).
- Open Swagger UI in a browser:
```
http://localhost:3000/api/docs
```
- Raw OpenAPI JSON:
```
http://localhost:3000/api/docs.json
```

## Packaging using Electron
The project has integration with Electron, allowing it to be packaged as an installer.

To package the app, first install dependencies in root of the directory with `npm install`, then build the React frontend with this command:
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
- The project uses ESLint to enforce proper syntax and style.
- Prettier is also used along with plugins that allow it to run with ESLint, however integration with ESLint has been disabled to avoid distractions.
    - To re-enable it, uncomment line 6 and 22 to 25 inside `./client/eslint.config.js`.
- To lint with Prettier, run:
```sh
npx prettier . --write
```