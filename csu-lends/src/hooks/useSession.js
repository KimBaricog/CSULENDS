import { useSyncExternalStore } from "react";
import { readSavedSession, supabase } from "../lib/supabase";
import { clearCache, openCache } from "../lib/pageCache";

// One session shared by the whole app. It is checked once when the app starts, so
// opening another page never has to wait for it again.
// Someone who was logged in last time sees their saved pages right away, while the
// login is checked in the background.
const savedSession = readSavedSession();
openCache(savedSession?.user.id);
let state = { session: savedSession, loading: !savedSession };
let started = false;
const listeners = new Set();

function update(checked) {
  // No answer but the login is still saved: the connection failed, they did not log out.
  const session = checked || readSavedSession();
  // Another student (or nobody) is signed in now: forget the previous one's pages.
  if (state.session?.user?.id !== session?.user?.id) clearCache(session?.user?.id);
  state = { session, loading: false };
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  if (!started) {
    started = true;
    supabase.auth.getSession().then(({ data }) => update(data.session));
    supabase.auth.onAuthStateChange((_event, session) => update(session));
  }
  return () => listeners.delete(listener);
}

const getState = () => state;

// Returns the current Supabase session and whether it is still being checked.
export default function useSession() {
  return useSyncExternalStore(subscribe, getState);
}
