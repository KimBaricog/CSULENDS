import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useUsageChoice } from "../lib/analytics";
import { onPhone, useInstallWay } from "../lib/install";
import "./style/consentbox.css";
import "./style/installtip.css";

const KEY = "csulends-install-tip"; // "no" = don't show

const isHidden = () => {
  try {
    return localStorage.getItem(KEY) === "no" || sessionStorage.getItem(KEY) === "no";
  } catch {
    return false;
  }
};

// Suggests adding CSULends to the home screen, on the Browse page only. Closing it hides it
// until the next visit; "Don't show this again" hides it for good.
export default function InstallTip() {
  const { pathname } = useLocation();
  const way = useInstallWay();
  const answered = useUsageChoice(); // one box at a time: "Can we count your visit?" goes first
  const [hidden, setHidden] = useState(isHidden);
  const [never, setNever] = useState(false);

  const onBrowse = pathname === "/" || pathname === "/browse";
  if (hidden || !answered || !onBrowse || way === "installed" || way === "none") return null;

  const close = () => {
    setHidden(true);
    try {
      (never ? localStorage : sessionStorage).setItem(KEY, "no");
    } catch {
      // Storage is blocked: it stays hidden until the page is reloaded.
    }
  };

  return (
    <section className="consent" aria-labelledby="installtip-title">
      <h2 id="installtip-title">
        {onPhone ? "Add CSULends to your home screen" : "Install CSULends on your computer"}
      </h2>
      <p>
        {onPhone
          ? "Open it in one tap and use it full screen, just like an app. No app store needed."
          : "Open it in one click, in its own window, just like an app."}
      </p>
      <label className="installtip-never">
        <input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} />
        Don't show this again
      </label>
      <div className="consent-actions">
        <button type="button" onClick={close}>
          Not now
        </button>
        <Link to="/settings#install" className="installtip-go" onClick={close}>
          Show me how
        </Link>
      </div>
    </section>
  );
}
