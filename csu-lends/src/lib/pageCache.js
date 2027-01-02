// Remembers what each page last showed, so opening it is instant while the newest data
// loads in the background. The main pages are also saved on this device, so they show
// right away the next time the site is opened. Logging out or switching accounts
// empties everything (see hooks/useSession.js).
const cache = new Map();
const MAX_ENTRIES = 60;

const STORE_KEY = "csulends-saved-pages";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SIZE = 1000000; // characters; browsers allow about 5 million for the whole site
const SAVE_DELAY_MS = 500;

// Only these are saved on the device. Left out on purpose:
// - chats and receipts: private, and chats must be gone 24 hours after the return
// - loan steps and check-ins: old ones could tell a student the wrong next step
// - search words
const SAVED =
  /^(browse:\["",|browse-counts:$|item-loans$|student-summaries$|student:|requests:|lending-waiting:|notifications:|profile:|my-summary:|my-reviews:|my-listing-count:|listings:)/;

let owner = null; // the student the saved pages belong to; null = a visitor
let saveTimer = null;

export const hasCached = (key) => cache.has(key);
export const getCached = (key) => cache.get(key);

export function setCached(key, value) {
  cache.delete(key); // re-adding moves it to the end, so the oldest entry is first
  cache.set(key, value);
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
  // Wait a moment, so many changes at once are written together.
  if (SAVED.test(key) && !saveTimer) saveTimer = setTimeout(save, SAVE_DELAY_MS);
}

function removeSaved() {
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {
    // Storage is blocked, so nothing was saved either.
  }
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    const pages = [...cache].filter(([key]) => SAVED.test(key));
    const text = JSON.stringify({ owner, savedAt: Date.now(), pages });
    if (text.length > MAX_SIZE) removeSaved();
    else localStorage.setItem(STORE_KEY, text);
  } catch {
    removeSaved(); // storage is full or blocked: the next visit shows the loading screen
  }
}

// Leaving the site: write what is still waiting.
window.addEventListener("pagehide", () => {
  if (saveTimer) save();
});

// Called once when the app starts: brings back the pages saved for this student.
export function openCache(userId) {
  owner = userId || null;
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (!saved) return;
    const fresh = Date.now() - saved.savedAt < MAX_AGE_MS;
    if (saved.owner !== owner || !fresh) removeSaved();
    else saved.pages.forEach(([key, value]) => cache.set(key, value));
  } catch {
    cache.clear();
    removeSaved(); // unreadable
  }
}

// Forgets everything. userId: who is using the site from now on.
export function clearCache(userId) {
  owner = userId || null;
  clearTimeout(saveTimer);
  saveTimer = null;
  cache.clear();
  removeSaved();
}
