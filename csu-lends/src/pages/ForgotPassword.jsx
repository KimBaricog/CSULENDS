import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase.js";
import AuthShell from "../components/AuthShell.jsx";
import Icon from "../components/Icon";

const RESEND_WAIT = 60; // seconds, so the email limit is not used up by repeated taps

// Step 1 of a password reset: send the student a link by email.
export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [wait, setWait] = useState(0);

  const startTimer = () => {
    setWait(RESEND_WAIT);
    const timer = setInterval(() => {
      setWait((s) => {
        if (s <= 1) clearInterval(timer);
        return s - 1;
      });
    }, 1000);
  };

  const send = async (event) => {
    event?.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(clean)) {
      setError("Enter the email you signed up with.");
      return;
    }
    setError("");
    setLoading(true);
    const { error: sendError } = await supabase.auth.resetPasswordForEmail(clean, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);

    if (sendError && sendError.status === 429) {
      setError("Too many tries. Please wait a minute and try again.");
      return;
    }
    // Other errors show the same screen, so strangers can't tell which emails have accounts.
    setSentTo(clean);
    startTimer();
  };

  if (sentTo) {
    return (
      <AuthShell navText="Remembered it?" navLink="/login" navLabel="Log in">
        <div className="login-form">
          <span className="auth-badge" aria-hidden="true"><Icon name="mail" /></span>
          <h1 className="login-title">Check your email</h1>
          <p className="login-subtitle">
            If an account uses <strong>{sentTo}</strong>, we sent it a link to
            choose a new password. The link works once and expires soon.
          </p>
          <ul className="auth-tips">
            <li>Look in your Spam or Promotions folder too.</li>
            <li>Open the link on this device and browser.</li>
          </ul>
          {error && (
            <div className="login-banner" role="alert">
              <span className="login-banner-icon">!</span>
              {error}
            </div>
          )}
          <button
            type="button"
            className="login-submit"
            onClick={send}
            disabled={loading || wait > 0}
          >
            {loading ? "Sending..." : wait > 0 ? `Send again in ${wait}s` : "Send the link again"}
          </button>
          <p className="login-foot">
            Wrong email?{" "}
            <button type="button" className="auth-linkbtn" onClick={() => setSentTo("")}>
              Use a different one
            </button>
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell navText="Remembered it?" navLink="/login" navLabel="Log in">
      <form className="login-form" onSubmit={send} noValidate>
        <h1 className="login-title">Reset your password</h1>
        <p className="login-subtitle">
          Enter your email and we'll send you a link to choose a new password.
        </p>
        <div className="login-field">
          <label htmlFor="reset-email" className="login-label">
            Email
          </label>
          <input
            id="reset-email"
            type="email"
            autoComplete="email"
            autoFocus
            className={`login-input ${error ? "login-input--error" : ""}`}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "reset-email-error" : undefined}
          />
          {error && (
            <p id="reset-email-error" className="login-error-text">
              {error}
            </p>
          )}
        </div>
        <button type="submit" className="login-submit" disabled={loading}>
          {loading ? "Sending..." : "Send reset link"}
        </button>
        <p className="login-foot">
          Signed up with Google? You don't need a password. Just{" "}
          <Link to="/login" className="login-link">
            continue with Google
          </Link>
          .
        </p>
      </form>
    </AuthShell>
  );
}
