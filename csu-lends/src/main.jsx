import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./App.jsx";
import "./theme.css";
import "./lib/install"; // listens for the browser's install offer from the start
import { startAnalytics } from "./lib/analytics";
import { applyTheme, watchSystemTheme } from "./lib/theme";

applyTheme();
watchSystemTheme();
startAnalytics(); // only if the student said yes before

// After an update is published, a tab that was already open can ask for a page file that
// no longer exists. Reload once to get the new version (at most once a minute).
window.addEventListener("vite:preloadError", (event) => {
  const KEY = "csulends-reloaded-at";
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) || 0) < 60000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return; // can't remember that we reloaded, so don't risk a reload loop
  }
  event.preventDefault();
  window.location.reload();
});

// The service worker makes CSULends installable as an app and receives push notifications.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
