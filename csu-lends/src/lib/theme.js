// Light / dark / system theme. The choice is saved in this browser only.
// index.html applies it before the page paints, so there is no white flash.
// Keep STORAGE_KEY in step with the small script in index.html.

export const STORAGE_KEY = "csulends-theme";
export const THEMES = ["system", "light", "dark"];

const systemQuery = () => window.matchMedia?.("(prefers-color-scheme: dark)");

export function getThemePref() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return THEMES.includes(saved) ? saved : "system";
  } catch {
    return "system";
  }
}

// "system" follows the phone or computer setting.
export const resolveTheme = (pref) =>
  pref === "system" ? (systemQuery()?.matches ? "dark" : "light") : pref;

export function applyTheme(pref = getThemePref()) {
  const theme = resolveTheme(pref);
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  // Tints the phone's status bar to match.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? "#0d131a" : "#f6f8fa");
}

export function setThemePref(pref) {
  try {
    if (pref === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Storage can be blocked. The theme still changes for this visit.
  }
  applyTheme(pref);
}

// Call once at start-up: follows the system setting live while "system" is chosen.
export function watchSystemTheme() {
  const query = systemQuery();
  if (!query) return;
  query.addEventListener?.("change", () => {
    if (getThemePref() === "system") applyTheme("system");
  });
}
