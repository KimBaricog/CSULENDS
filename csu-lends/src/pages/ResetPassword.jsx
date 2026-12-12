import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase.js";
import AuthShell from "../components/AuthShell.jsx";

const MIN_PASSWORD_LENGTH = 8; // same rule as the sign-up form

// An expired or already-used link comes back with an error in the address.
const linkHasError = () =>
  Boolean(
    new URLSearchParams(window.location.hash.slice(1)).get("error") ||
      new URLSearchParams(window.location.search).get("error"),
  );

// Step 2 of a password reset: the email link signs the student in, then they pick a new password.
export default function ResetPassword() {
  const navigate = useNavigate();
  // null = checking, true = can reset, false = bad link
  const [ready, setReady] = useState(() => (linkHasError() ? false : null));
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (linkHasError()) return undefined;

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setReady(true);
    });
    // Give the link a moment to sign the student in before calling it broken.
    const timer = setTimeout(() => setReady((r) => (r === null ? false : r)), 4000);

    return () => {
      data.subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  const save = async (event) => {
    event.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH)
      return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    if (password !== confirm) return setError("The passwords do not match.");

    setError("");
    setSaving(true);
    const { error: saveError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (saveError) {
      setError(
        saveError.code === "same_password"
          ? "Choose a password you have not used before."
          : "Could not save your password. Please request a new link.",
      );
      return;
    }
    navigate("/browse", { replace: true });
  };

  if (ready === null) {
    return (
      <AuthShell>
        <div className="login-form">
          <h1 className="login-title">Opening your link...</h1>
          <p className="login-subtitle">This only takes a second.</p>
        </div>
      </AuthShell>
    );
  }

  if (ready === false) {
    return (
      <AuthShell navLink="/login" navLabel="Log in">
        <div className="login-form">
          <span className="auth-badge auth-badge--warn" aria-hidden="true">!</span>
          <h1 className="login-title">This link has expired</h1>
          <p className="login-subtitle">
            Reset links work once and only for a short time. Ask for a new one
            and open it on this device.
          </p>
          <Link to="/forgot-password" className="login-submit auth-linksubmit">
            Get a new link
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <form className="login-form" onSubmit={save} noValidate>
        <h1 className="login-title">Choose a new password</h1>
        <p className="login-subtitle">
          You'll stay logged in on this device after saving.
        </p>
        {error && (
          <div className="login-banner" role="alert">
            <span className="login-banner-icon">!</span>
            {error}
          </div>
        )}
        <div className="login-field">
          <label htmlFor="new-password" className="login-label">
            New password
          </label>
          <div className="login-input-wrap">
            <input
              id="new-password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              autoFocus
              className="login-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="login-toggle"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show ? "Hide" : "Show"}
            </button>
          </div>
          <p className="auth-hint">At least {MIN_PASSWORD_LENGTH} characters.</p>
        </div>
        <div className="login-field">
          <label htmlFor="confirm-password" className="login-label">
            Type it again
          </label>
          <input
            id="confirm-password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            className="login-input"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        <button type="submit" className="login-submit" disabled={saving}>
          {saving ? "Saving..." : "Save new password"}
        </button>
      </form>
    </AuthShell>
  );
}
