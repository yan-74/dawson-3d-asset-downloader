import axios from "axios";
import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import "./AuthPage.css";

// Login form for Autodesk/ShotGrid access.
function AuthenticateAutodesk({ token, setToken }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [emailError, setEmailError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Enable submit only when credentials are present and not already submitting.
  const canSubmit = useMemo(() => {
    return email.trim().length > 0 && password.length > 0 && !isSubmitting;
  }, [email, password, isSubmitting]);

  const authenticate = async () => {
    setErrorMessage("");
    setEmailError("");



    setIsSubmitting(true);
    try {
      const response = await axios.post(
        "/api/v1/auth/me",
        {
          username: email,
          password,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );
      setToken(response.data.token);
    } catch (error) {
      setToken(undefined);
      if (error?.response?.data) {
        setErrorMessage(String(error.response.data?.error ?? "Login failed"));
      } else {
        setErrorMessage(`${error?.code ?? "ERR"}: ${error?.message ?? "Login failed"}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (token) {
    return <Navigate to="/" replace />;
  }

  return (
    <section className="login-page">
      <div className="login-card">
        <h1 className="login-card__title">3D Animation Asset Downloader</h1>
        <div className="login-card__body">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!canSubmit) return;
              authenticate();
            }}
          >
            <div className="login-field">
              <label htmlFor="username">Username:</label>
              <input
                id="username"
                type="text"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Username"
                required
              />
              {emailError && <p className="login-error">{emailError}</p>}
            </div>

            <div className="login-field">
              <label htmlFor="password">Password:</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {/* link to Autodesk password reset page */}
            <div className="login-forgot">
              <a href="https://www.autodesk.com/support/account/manage/use/reset" target="_blank" rel="noopener noreferrer">
                Forgot Password?
              </a>
            </div>

            {errorMessage && <p className="login-error">{errorMessage}</p>}

            <div className="login-actions">
              <button className="login-button" type="submit" disabled={!canSubmit}>
                {isSubmitting ? "Logging in..." : "Login"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}

export default AuthenticateAutodesk;