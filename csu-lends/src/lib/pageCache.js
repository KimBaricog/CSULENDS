// Remembers what each page last showed, so going back to it is instant while the
// newest data loads in the background. Kept in memory only: closing the tab, logging
// out or switching accounts empties it (see hooks/useSession.js).
const cache = new Map();
const MAX_ENTRIES = 60;

export const hasCached = (key) => cache.has(key);
export const getCached = (key) => cache.get(key);

export function setCached(key, value) {
  cache.delete(key); // re-adding moves it to the end, so the oldest entry is first
  cache.set(key, value);
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
}

export const clearCache = () => cache.clear();
