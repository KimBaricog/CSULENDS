import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const CHECK_EVERY_MS = 5 * 60 * 1000;
const NONE = [];

// Items a lender says they handed to me that I have not confirmed yet.
// Also confirms pickups that waited too long: the database decides which ones are due.
// Needs supabase/sql/pickup_confirm.sql; without it the list stays empty.
export default function usePickups(userId, latestNotificationId, onConfirmed) {
  const [state, setState] = useState({ userId: null, rows: NONE });

  const refreshPickups = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from("loan_checkins")
      .select(
        "request_id, auto_confirm_at, request:borrow_requests!inner(borrower_id, status, item:items(name, owner:profiles!owner_id(full_name)))",
      )
      .eq("request.borrower_id", userId)
      .eq("request.status", "accepted")
      .not("handed_over_at", "is", null)
      .is("received_at", null)
      .is("pickup_problem_at", null)
      .order("auto_confirm_at", { ascending: true });
    if (!error) setState({ userId, rows: data || NONE });
  }, [userId]);

  // A handover sends a notification, so a new one is the moment to look again.
  useEffect(() => {
    refreshPickups();
  }, [refreshPickups, latestNotificationId]);

  useEffect(() => {
    if (!userId) return undefined;
    let timer;
    const confirmDue = async () => {
      if (document.visibilityState !== "visible") return;
      const { data, error } = await supabase.rpc("confirm_due_pickups");
      if (error?.code === "PGRST202") clearInterval(timer); // not set up
      if (data > 0) {
        onConfirmed();
        refreshPickups();
      }
    };
    timer = setInterval(confirmDue, CHECK_EVERY_MS);
    confirmDue();
    return () => clearInterval(timer);
  }, [userId, onConfirmed, refreshPickups]);

  return { pickups: state.userId === userId ? state.rows : NONE, refreshPickups };
}
