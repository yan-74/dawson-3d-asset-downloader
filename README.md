# 3D-Animation-Pipeline-Project

**Team: Yan Chi Ng & Shuyuan Yin**

A tool for the 3D Animation department to filter and download files and student projects from Shotgrid in an organised manner. 

## Planned Features
- Bulk download of all versions per shot/asset
- Automatic folder structuring
- Filtering (latest version only, approved versions, etc.)
- Search functionality for projects and assets
- Desktop packaging (Electron or Tauri)

## Tech Stack

### Backend
- Node.js
- Express

### API
- Autodesk Flow ShotGrid REST API

### Frontend (planned or in progress)
- React (Vite)

## Running the project
### ENV Setup
- Some enviroment variables are required
- An single env `SG_URL` variable is used for the project
- To inject it, copy the file 
### Developpment 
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
- `concurrently` is used to run both the server and the frontend at the same time for development
- Inside the root project directory, install dependencies with
```sh
npm install
```
- To start the project in development, run the following command
```sh
npm run dev
```

## Style and Linting
- The project uses ESLint to enforce proper syntax and style
- Prettier is also used along with plugins that allows it to run with eslint, however integration with eslint has been disabled
- To lint with prettier, run
```sh
npx prettier . --write
```