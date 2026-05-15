import axios from "axios";
import "./ProjectsPage.css";
import { useState } from "react";
import { Navigate } from "react-router-dom";

function AuthenticateAutodesk({ token, setToken }) {
  const [errorMessage, setError] = useState();
  

  const authenticate = async (formData) => {
    axios
      .post(
        "/api/v1/auth/me",
        {
          username: formData.get("username"),
          password: formData.get("password"),
        },
        {
          headers: {
            "Content-Type":"application/json",
          },
        },
      )
      .then(function (response) {
        setError(undefined);
        setToken(response.data.token);
        console.log(response);
      })
      .catch(function (error) {
        setToken(undefined);
        if (error.response) {
          setError(`${JSON.stringify(error.response.data)}`);
        } else {
          setError(`${error.code}:${error.message}`);
        }
      });
  };

  if(token){
    return <Navigate to="/" replace/>
  }
  
  return (
    <section>
      <h1>Authenticate to autodesk</h1>
			{errorMessage && <p>Error: {errorMessage}</p>}
      <form action={authenticate} method="POST">
        <label htmlFor="username">Input username:</label>
        <input name="username" id="username" />
        <label htmlFor="password">Input password:</label>
        <input name="password" id="password" type="password" />
        <button type="submit">submit</button>
      </form>
    </section>
  );
}

export default AuthenticateAutodesk;