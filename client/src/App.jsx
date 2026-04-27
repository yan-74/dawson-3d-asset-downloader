import { useState } from "react";
// import './App.css'
import axios from "axios";

function App() {
  const [token, setToken] = useState();
  const [errorMessage, setError] = useState();

  return (
    <section>
      {errorMessage &&
        <p>Error: {errorMessage}</p>}
      {!token && 
        <AuthenticateAutodesk setToken={setToken} setError={setError}/>}
    </section>
  );
}

function AuthenticateAutodesk({ setToken, setError }) {
  const authenticate = async (formData) => {
    axios
      .post(
        "https://dawsonsite.shotgunstudio.com/api/v1.1/auth/access_token",
        {
          username: formData.get("username"),
          password: formData.get("password"),
          grant_type: "password",
        },
        {
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
          },
        },
      )
      .then(function (response) {
        //reset error
        setError(undefined)
        setToken(response.access_token);
        // TODO: Remove
        console.log(response);
      })
      .catch(function (error) {
        // Resets token
        setToken(undefined);
        // if error has a response body
        if(error.response){
          setError(`${JSON.stringify(error.response.data)}`)
        }else{
          setError(`${error.code}:${error.message}`);
        }
      });
  };

  return (
    <section>
      <h1>Authenticate to autodesk</h1>
      <form action={authenticate} method="POST">
        <label htmlFor="username">Input username:</label>
        <input name="username" id="username"></input>
        <label htmlFor="password">Input password:</label>
        <input name="password" id="password"></input>
        <button type="submit">submit</button>
      </form>
    </section>
  );
}

function FetchFromAutodesk({ token }) {}

export default App;
