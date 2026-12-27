import { useSyncExternalStore } from "react";
import { supabase } from "../lib/supabase";
import { clearCache } from "../lib/pageCache";

// One session shared by the whole app. It is checked once when the app starts, so
// opening another page never has to wait for it again.
let state = { session: null, loading: true };
let started = false;
const listeners = new Set();

function update(session) {
  // Another student (or nobody) is signed in now: forget the previous one's pages.
  if (state.session?.user?.id !== session?.user?.id) clearCache();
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
