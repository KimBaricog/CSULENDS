import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import useSession from "./useSession";

// Returns the signed-in student's row from the profiles table (includes is_admin).
export default function useProfile() {
  const { session, loading: sessionLoading } = useSession();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const userId = session?.user?.id;

  useEffect(() => {
    if (sessionLoading) return;
    if (!userId) {
      setProfile(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    supabase
      .from("profiles")
      .select("id, full_name, program, is_admin, is_verified, avatar_url")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) {
          setProfile(data);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [userId, sessionLoading]);

  return { profile, loading: sessionLoading || loading };
}
