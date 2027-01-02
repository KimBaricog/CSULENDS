import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://nupnpoxrrqjuqzeuqsgm.supabase.co";
const supabaseKey = "sb_publishable_6UosbW8KDmaG8i1QrlLmLA_L74eK9mz";

export const supabase = createClient(supabaseUrl, supabaseKey);

// The login saved on this device, read without waiting for the network. It may have
// expired: supabase renews it before its next request, or removes it if it can't.
export function readSavedSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(supabase.auth.storageKey));
    return saved?.user?.id && saved.access_token && saved.refresh_token ? saved : null;
  } catch {
    return null;
  }
}
