import { useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import {CookiesProvider} from "react-cookie"
import ProjectsPage from "./pages/ProjectsPage.jsx";
import FilesPage from "./pages/FilesPage.jsx";

function App() {
  const [token, setToken] = useState();
  const [listOfProjects, setListOfProjects] = useState([]);
  

  const setTokenAndResetProjects = (nextToken) => {
    setToken(nextToken);
    setListOfProjects([]);
  };

  return (
    <CookiesProvider defaultSetOptions={{ path: '/' }}>
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <ProjectsPage
                token={token}
                setToken={setTokenAndResetProjects}
                listOfProjects={listOfProjects}
                setListOfProjects={setListOfProjects}
              />
            }
          />
          <Route
            path="/projects/:projectId"
            element={<FilesPage token={token} />}
          />
        </Routes>
      </BrowserRouter>
    </CookiesProvider>
  );
}

export default App;
