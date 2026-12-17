import React, { useState } from "react";
import "./authentication.css";

function LoginScreen({ onSignIn, error }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!email.trim() || !password) return;

    setSubmitting(true);
    try {
      await onSignIn(email.trim(), password, rememberMe);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-icon">V</div>
          <div className="brand-text">
            <strong>Vermeulen</strong>
            <span>Family Hub</span>
          </div>
        </div>

        <div className="login-heading">
          <div className="eyebrow">YOUR FAMILY, ONE PLACE</div>
          <h1>Welcome home.</h1>
          <p>
            Sign in to access your family's shared space
            and keep everything connected.
          </p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="login-email">Email address</label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            placeholder="Enter your email address"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          <div className="login-options">
            <label className="remember-option">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
              />
              <span>Keep me signed in</span>
            </label>
          </div>

          {error && <div className="login-error" role="alert">{error}</div>}

          <button className="primary-button login-button" type="submit" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="login-footer">
          <span>♥</span>
          A shared space for the whole family
        </div>
      </div>

      <div className="login-page-footer">Vermeulen Family Hub</div>
    </main>
  );
}

export default LoginScreen;
