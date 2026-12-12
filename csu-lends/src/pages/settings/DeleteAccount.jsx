import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import useSession from "../../hooks/useSession";
import {
  SettingsGroup,
  SettingsRow,
  SettingsShell,
} from "../../components/settings/SettingsUI";
import {
  deleteMyAccount,
  downloadMyData,
  findActiveLoans,
} from "../../lib/account";
import { formatShortDate } from "../../lib/availability";

const BACK = { to: "/settings", label: "Settings" };
const CONFIRM_WORD = "DELETE";

// This page is public on purpose: after the account is deleted the student is
// logged out, and the page has to stay to say so.
export default function DeleteAccount() {
  const { session, loading } = useSession();
  const user = session?.user;
  const userId = user?.id;

  const [loans, setLoans] = useState(null); // null while checking
  const [checkFailed, setCheckFailed] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    findActiveLoans(userId)
      .then((rows) => active && setLoans(rows))
      .catch(() => {
        if (!active) return;
        setCheckFailed(true);
        setLoans([]);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  if (done) {
    return (
      <SettingsShell title="Your account was deleted">
        <SettingsGroup>
          <div className="st-block">
            <p>
              Your profile, listings, photos and notifications were removed, and
              you were signed out on all devices.
            </p>
            <p>Thank you for sharing with your classmates.</p>
          </div>
        </SettingsGroup>
        <SettingsGroup>
          <SettingsRow label="Go to the home page" to="/" center />
        </SettingsGroup>
      </SettingsShell>
    );
  }

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const hasActiveLoans = loans && loans.length > 0;
  const canDelete =
    loans !== null && !hasActiveLoans && typed.trim() === CONFIRM_WORD && !busy;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadMyData(user);
    } catch {
      setError("Could not prepare your data. Please try again.");
    }
    setDownloading(false);
  };

  const handleDelete = async (event) => {
    event.preventDefault();
    if (!canDelete) return;
    setBusy(true);
    setError("");
    try {
      await deleteMyAccount(userId);
      setDone(true);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <SettingsShell title="Delete account" back={BACK}>
      <SettingsGroup title="What happens">
        <div className="st-block">
          <ul>
            <li>Your profile, photo, bio and program are removed.</li>
            <li>All your listings are taken down and their photos deleted.</li>
            <li>
              Requests that are still waiting are declined or cancelled, and the
              other students are told.
            </li>
            <li>Your notifications and verification are deleted.</li>
            <li>You are signed out on every device and cannot log back in.</li>
            <li>
              Past loans, receipts and ratings stay for the other students, but
              they show you as &quot;Deleted user&quot;.
            </li>
          </ul>
          <p>
            <strong>This cannot be undone.</strong> If you sign up again later,
            you start with a new, empty account.
          </p>
        </div>
      </SettingsGroup>

      <SettingsGroup
        title="Keep a copy"
        footer="Download your data first if you want to keep your history."
      >
        <SettingsRow
          icon="download"
          tone="green"
          label="Download your data"
          value={downloading ? "Preparing..." : null}
          onClick={handleDownload}
          disabled={downloading}
        />
      </SettingsGroup>

      {hasActiveLoans && (
        <SettingsGroup title="Finish your loans first">
          <div className="st-block">
            <p className="st-message st-message--warn" style={{ marginTop: 0 }}>
              You have {loans.length} active{" "}
              {loans.length === 1 ? "loan" : "loans"}. Mark{" "}
              {loans.length === 1 ? "it" : "them"} as returned before deleting
              your account.
            </p>
            <ul>
              {loans.map((loan) => (
                <li key={loan.id}>
                  {loan.item?.name || "An item"}, due{" "}
                  {formatShortDate(loan.end_date)}
                </li>
              ))}
            </ul>
          </div>
          <SettingsRow label="Go to my requests" to="/requests" />
        </SettingsGroup>
      )}

      <SettingsGroup title="Confirm">
        <form className="st-block" onSubmit={handleDelete} noValidate>
          {checkFailed && (
            <p className="st-message st-message--warn" style={{ marginTop: 0 }}>
              We could not check your loans. If you have an active loan, the
              delete will be refused.
            </p>
          )}
          <label className="st-field">
            Type {CONFIRM_WORD} to confirm
            <input
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={hasActiveLoans}
            />
          </label>
          {error && (
            <p className="st-message st-message--error" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="st-btn st-btn--danger st-btn--full"
            disabled={!canDelete}
          >
            {busy ? "Deleting..." : "Delete my account"}
          </button>
        </form>
      </SettingsGroup>

      <p className="st-group-footer">
        Changed your mind? <Link to="/settings">Go back to Settings</Link>.
      </p>
    </SettingsShell>
  );
}
