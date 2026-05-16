import axios from "axios";
import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import "./AuthPage.css";

// prevents non email input / basic validation
function isValidEmail(value) {
  const email = String(value || "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function AuthenticateAutodesk({ token, setToken }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [emailError, setEmailError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  //true only when email+password are filled & not already submitting (disables submit button)
  const canSubmit = useMemo(() => {
    return email.trim().length > 0 && password.length > 0 && !isSubmitting;
  }, [email, password, isSubmitting]);

  const authenticate = async () => {
    setErrorMessage("");
    setEmailError("");

    if (!isValidEmail(email)) {
      setEmailError(
        "Invalid email. Please enter the email used for your Flow Production account.",
      );
      return;
    }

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
        <h1 className="login-card__title">Flow Production Asset Downloader</h1>
        <div className="login-card__body">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!canSubmit) return;
              authenticate();
            }}
          >
            <div className="login-field">
              <label htmlFor="email">Email:</label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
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
              <a href="https://www.autodesk.com/support/account/manage/use/reset">Forgot Password?</a>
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