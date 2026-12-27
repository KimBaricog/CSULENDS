import { useEffect } from "react";
import { supabase } from "../lib/supabase";
import useCachedState from "./useCachedState";

// Gives you { [itemId]: [{ start_date, end_date }, ...] } with the accepted,
// not-yet-returned loans of the items you pass in. Items with no loans are left
// out. Pass the result for one item to availabilityOf() in lib/availability.
// It loads quietly: if it fails, items simply show no borrowed status.
export default function useItemLoans(ids) {
  const [loans, setLoans] = useCachedState("item-loans", {});
  const key = [...new Set(ids.filter((id) => id != null).map(String))]
    .sort()
    .join(",");

  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    const requested = key.split(",");

    supabase
      .rpc("item_loans", { p_items: requested })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error("Could not load item availability:", error);
          return;
        }
        setLoans((current) => {
          const next = { ...current };
          // Clear the requested items first, so returned loans disappear.
          requested.forEach((id) => delete next[id]);
          (data || []).forEach((row) => {
            (next[row.item_id] ||= []).push(row);
          });
          return next;
        });
      });

    return () => {
      active = false;
    };
  }, [key, setLoans]);

  return loans;
}
