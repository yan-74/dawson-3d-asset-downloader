import { useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import ProjectsPage from "./pages/ProjectsPage.jsx";
import FilesPage from "./pages/FilesPage.jsx";
import { useEffect } from "react";
import axios from "axios";
import logout from "./utils/logout.js";

function App() {
  const [token, setToken] = useState();
  const [listOfProjects, setListOfProjects] = useState([]);

  const setTokenAndResetProjects = (nextToken) => {
    setToken(nextToken);
    setListOfProjects([]);
  };

  // inspired by https://youtu.be/AcYF18oGn6Y?si=BMSLQr5oqsC-wbLt
  // useEffect to get token from server if it already exists
  useEffect(()=>{
    axios.get(
      "/api/v1/auth/refresh"
    ).then((response)=>{
      //if null, assume that user has not authenticate on the server yet
      const reqToken = response.data.token
      if(!reqToken){
        return;
      }
      setToken(reqToken)
    }).catch(()=>{
      //clear token and logout
      logout()
      setToken(undefined)
    })
  }, [])

  return (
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
  );
}

export default App;
