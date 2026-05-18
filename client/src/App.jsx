import { useState, useRef } from "react";
import "./fonts.css";
import { BrowserRouter, Route, Routes, } from "react-router-dom";
import ProjectsPage from "./pages/ProjectsPage.jsx";
import FilesPage from "./pages/FilesPage.jsx";
import { useEffect } from "react";
import axios from "axios";
import logout from "./utils/logout.js";
import refreshToken from "./utils/refresh.js";
import AuthenticateAutodesk from "./pages/AuthPage.jsx";

function App() {
  const [token, setToken] = useState();
  const [listOfProjects, setListOfProjects] = useState([]);
  const isMountedRef = useRef(false);


  const setTokenAndResetProjects = (nextToken) => {
    setToken(nextToken);
    setListOfProjects([]);
  };

  // inspired by https://youtu.be/AcYF18oGn6Y?si=BMSLQr5oqsC-wbLt and 
  // https://stackoverflow.com/questions/77456970/prevent-multiple-fetching-for-strict-mode
  // useEffect to get token from server if it already exists
  useEffect(()=>{
    // hack:
    // prevents strict mode from consumming refresh token by running twice
    // TODO: add some kind of queue on the backend and check if the token was fetched recently
    // avoids hitting autodesk flow too much
    if (!isMountedRef.current) {
      isMountedRef.current = true;
      refreshToken().then(
        (res)=>{
          if(!res){
            return;
          }
          setToken(res);
        }
      ).catch(()=>{
        //clear token and logout
        logout(setTokenAndResetProjects)
        setToken(undefined)
      })
    }
  }, [])

  useEffect(()=>{
    const refreshInterceptor = axios.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config
        //TODO: check if this actually catching the problem,
        // based on error codes in the backend, most of the routes return
        // error 400 instead of 401 or 403
        const errResponse = error.response?.status
        if (errResponse === 401 || errResponse === 403){
          try{
            // attempt refresh
            const newToken = await refreshToken();

            setToken(newToken)
            originalRequest.headers.Authorization = `Bearer ${newToken}`
            originalRequest._retry = true

            return axios(originalRequest)
          }catch{
            logout(setTokenAndResetProjects)
            setToken(undefined)
          }
        }
        //propagate error
        return Promise.reject(error);
      }
    )

    //cleanup: remove interceptor to avoid duplicates
    return () => axios.interceptors.response.eject(refreshInterceptor)
  }, [setToken])
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            <AuthenticateAutodesk
              setToken={setToken}
              token={token}
            />
          }
        />
        <Route
          path="/"
          element={
            <ProjectsPage
              token={token}
              setToken={setTokenAndResetProjects}
              listOfProjects={listOfProjects}
              setListOfProjects={setListOfProjects}
              setTokenAndResetProjects={setTokenAndResetProjects}
            />
          }
        />
        <Route
          path="/projects/:projectId"
          element={<FilesPage token={token} setTokenAndResetProjects={setTokenAndResetProjects} />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
