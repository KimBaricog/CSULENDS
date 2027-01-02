import { useEffect, useSyncExternalStore } from "react";
import { fetchMyProfile } from "../lib/myProfile";
import { getCached, setCached } from "../lib/pageCache";
import useSession from "./useSession";

// One profile shared by the whole app, so the header, menus and pages don't each
// download it. Every newly opened page still refreshes it in the background.
let state = { userId: null, profile: null, loaded: false };
let inFlight = null; // { userId, promise }
const listeners = new Set();

const getState = () => state;
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function load(userId) {
  if (inFlight?.userId === userId) return inFlight.promise;
  const request = { userId };
  request.promise = fetchMyProfile(userId)
    .then(({ data, error }) => {
      if (inFlight !== request) return; // replaced by a newer request
      inFlight = null;
      // If a refresh fails, keep showing what we already have.
      const keep = error && state.userId === userId;
      if (!error) setCached(`profile:${userId}`, data);
      state = { userId, profile: keep ? state.profile : data, loaded: true };
      listeners.forEach((listener) => listener());
    });
  inFlight = request;
  return request.promise;
}

// Call after saving a change to the profile, so it shows everywhere right away.
export function refreshProfile(userId) {
  inFlight = null; // a request sent before the change could bring back old data
  return userId ? load(userId) : Promise.resolve();
}

// Returns the signed-in student's row from the profiles table (includes is_admin).
// While loading is true, profile can be the one saved on the last visit: fine for showing
// a name or picture, but wait for loading before deciding what the student may do.
export default function useProfile() {
  const { session, loading: sessionLoading } = useSession();
  const shared = useSyncExternalStore(subscribe, getState);
  const userId = session?.user?.id;

  useEffect(() => {
    if (userId) load(userId);
  }, [userId]);

  const ready = Boolean(userId) && shared.loaded && shared.userId === userId;
  return {
    profile: ready ? shared.profile : (userId && getCached(`profile:${userId}`)) || null,
    loading: sessionLoading || (Boolean(userId) && !ready),
  };
}
