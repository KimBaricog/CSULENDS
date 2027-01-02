import { supabase } from "./supabase";

// The signed-in student's whole profile row: { data, error }.
// It comes from a database function, because students can't read the private columns
// (such as is_admin) from the table (supabase/sql/security_hardening_4.sql and _5.sql).
export async function fetchMyProfile(userId) {
  const result = await supabase.rpc("my_profile");
  if (result.error?.code !== "PGRST202") return result;
  // The function is not set up yet: read the table like before.
  return supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
}
