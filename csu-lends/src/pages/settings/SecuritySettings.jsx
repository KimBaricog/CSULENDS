import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import useSession from "../../hooks/useSession";
import {
  SettingsGroup,
  SettingsRow,
  SettingsShell,
} from "../../components/settings/SettingsUI";

const BACK = { to: "/settings", label: "Settings" };
const MIN_PASSWORD_LENGTH = 8; // same rule as the sign-up form

const PROVIDER_NAMES = { google: "Google", email: "Email and password" };

function ChangePassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { type: "ok" | "error", text }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage(null);
    if (password.length < MIN_PASSWORD_LENGTH)
      return setMessage({
        type: "error",
        text: `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
      });
    if (password !== confirm)
      return setMessage({ type: "error", text: "The passwords do not match." });

    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);

    if (error) {
      const reauth = /reauthenticat|recent/i.test(error.message || "");
      return setMessage({
        type: "error",
        text: reauth
          ? "For your safety, log out and log in again, then change your password."
          : error.message?.includes("different")
            ? "Choose a password you have not used before."
            : "Could not change your password. Please try again.",
      });
    }
    setPassword("");
    setConfirm("");
    setMessage({ type: "ok", text: "Your password was changed." });
  };

  return (
    <form className="st-block" onSubmit={handleSubmit} noValidate>
      <label className="st-field">
        New password
        <input
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <label className="st-field">
        Confirm new password
        <input
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </label>
      {message && (
        <p
          className={`st-message st-message--${message.type}`}
          role={message.type === "error" ? "alert" : "status"}
        >
          {message.text}
        </p>
      )}
      <button type="submit" className="st-btn" disabled={busy}>
        {busy ? "Saving..." : "Change password"}
      </button>
    </form>
  );
}

export default function SecuritySettings() {
  const navigate = useNavigate();
  const { session } = useSession();
  const user = session?.user;
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  if (!user) return null;

  const providers = [
    ...new Set((user.identities || []).map((i) => i.provider)),
  ];
  const hasPassword = providers.includes("email");
  const memberSince = new Date(user.created_at).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const signOutOthers = async () => {
    setBusy(true);
    setNotice(null);
    const { error } = await supabase.auth.signOut({ scope: "others" });
    setBusy(false);
    setNotice(
      error
        ? { type: "error", text: "Could not sign out other devices. Please try again." }
        : { type: "ok", text: "You were signed out everywhere except here." },
    );
  };

  const logOut = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  return (
    <SettingsShell title="Sign-in and security" back={BACK}>
      <SettingsGroup title="Your account">
        <SettingsRow label="Email" value={user.email} />
        <SettingsRow
          label="Signed in with"
          value={
            providers.map((p) => PROVIDER_NAMES[p] || p).join(", ") || "Email"
          }
        />
        <SettingsRow label="Member since" value={memberSince} />
      </SettingsGroup>

      {hasPassword ? (
        <SettingsGroup title="Change password">
          <ChangePassword />
        </SettingsGroup>
      ) : (
        <SettingsGroup
          title="Password"
          footer="You sign in with Google, so there is no CSULends password. Manage your password and two-step verification in your Google account."
        >
          <SettingsRow
            label="Google account security"
            href="https://myaccount.google.com/security"
          />
        </SettingsGroup>
      )}

      <SettingsGroup
        title="Devices"
        footer="Use this if you logged in on a shared or lost phone or computer. You stay logged in here."
      >
        <SettingsRow
          icon="devices"
          tone="blue"
          label={busy ? "Signing out..." : "Sign out of all other devices"}
          onClick={signOutOthers}
          disabled={busy}
        />
        {notice && (
          <div className="st-block">
            <p
              className={`st-message st-message--${notice.type}`}
              role="status"
              style={{ marginTop: 0 }}
            >
              {notice.text}
            </p>
          </div>
        )}
      </SettingsGroup>

      <SettingsGroup>
        <SettingsRow label="Log out" danger center onClick={logOut} />
      </SettingsGroup>
    </SettingsShell>
  );
}
