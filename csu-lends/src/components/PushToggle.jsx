import { useCallback, useEffect, useState } from "react";
import useSession from "../hooks/useSession";
import {
  pushSupported,
  needsHomeScreen,
  getSubscription,
  enablePush,
  disablePush,
  syncPush,
} from "../lib/push";
import "./style/pushtoggle.css";

// A switch for phone and desktop notifications, with a clear message for every state.
export default function PushToggle() {
  const { session } = useSession();
  const userId = session?.user?.id;

  const [status, setStatus] = useState("loading"); // loading | unsupported | homescreen | blocked | off | on
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!pushSupported()) {
      setStatus(needsHomeScreen() ? "homescreen" : "unsupported");
      return;
    }
    if (needsHomeScreen()) return setStatus("homescreen");
    if (Notification.permission === "denied") return setStatus("blocked");
    const subscription = await getSubscription();
    setStatus(
      subscription && Notification.permission === "granted" ? "on" : "off",
    );
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (status === "on" && userId) syncPush(userId).catch(() => {});
  }, [status, userId]);

  const toggle = async () => {
    if (!userId || busy) return;
    setBusy(true);
    setError("");
    try {
      if (status === "on") await disablePush();
      else await enablePush(userId);
    } catch (e) {
      setError(e.message || "Something went wrong. Please try again.");
    }
    await refresh();
    setBusy(false);
  };

  const messages = {
    unsupported: "This browser does not support notifications.",
    homescreen:
      "On iPhone, tap Share, then Add to Home Screen, and open CSULends from there to turn this on.",
    blocked:
      "Notifications are blocked. Allow them for this site in your browser settings, then come back.",
  };

  return (
    <div className="pushtoggle">
      <div className="pushtoggle-text">
        <strong>Notifications on this device</strong>
        <p>
          {status === "on"
            ? "You will get an alert when someone replies, accepts a request, or a loan is due, even when the app is closed."
            : "Get an alert when someone replies, accepts a request, or a loan is due, even when the app is closed."}
        </p>
        {messages[status] && (
          <p className="pushtoggle-note">{messages[status]}</p>
        )}
        {error && (
          <p className="pushtoggle-error" role="alert">
            {error}
          </p>
        )}
      </div>

      {(status === "on" || status === "off") && (
        <button
          type="button"
          role="switch"
          aria-checked={status === "on"}
          aria-label="Notifications on this device"
          className={`pushtoggle-switch ${status === "on" ? "is-on" : ""}`}
          onClick={toggle}
          disabled={busy}
        >
          <span />
        </button>
      )}
    </div>
  );
}
