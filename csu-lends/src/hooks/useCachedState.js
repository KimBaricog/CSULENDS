import { useCallback, useState } from "react";
import { getCached, hasCached, setCached } from "../lib/pageCache";

const read = (key, initial) => (hasCached(key) ? getCached(key) : initial);

// useState that remembers its value under `key` after the page closes
// (and, for the main pages, after the site closes: see lib/pageCache.js).
//   const [rows, setRows, cached] = useCachedState(`rows:${userId}`, EMPTY);
// cached: true once there is a remembered value, so the page can skip its skeleton.
// When the key changes (another tab or student), the value for the new key is shown.
export default function useCachedState(key, initial) {
  const [slot, setSlot] = useState(() => ({ key, value: read(key, initial) }));

  let current = slot;
  if (slot.key !== key) {
    current = { key, value: read(key, initial) };
    setSlot(current);
  }

  const setValue = useCallback(
    (next) => {
      setSlot((now) => {
        const previous = now.key === key ? now.value : read(key, initial);
        const value = typeof next === "function" ? next(previous) : next;
        setCached(key, value);
        // A late answer for an earlier key is remembered, but not shown.
        return now.key === key ? { key, value } : now;
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  return [current.value, setValue, hasCached(key)];
}
