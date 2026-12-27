import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useCachedState from "../hooks/useCachedState";
import useItemLoans from "../hooks/useItemLoans";
import { formatFee, ITEM_STATUS } from "../lib/itemOptions";
import { availabilityLabel, availabilityOf } from "../lib/availability";
import "./style/mylistings.css";
import Reveal from "./Reveal";
import { SkeletonRows } from "./Skeleton";
import Photo from "./Photo";

const STATUS_LABELS = {
  [ITEM_STATUS.PENDING]: {
    text: "Waiting for review",
    className: "listings-pill--pending",
  },
  [ITEM_STATUS.APPROVED]: {
    text: "Live on Browse",
    className: "listings-pill--approved",
  },
  [ITEM_STATUS.REJECTED]: {
    text: "Not approved",
    className: "listings-pill--rejected",
  },
};

// The student's own items and where each one is in the review.
// Change refreshKey to make it reload (the Lend page does this after a submit).
const NONE = [];

export default function MyListings({ refreshKey = 0 }) {
  const { session } = useSession();
  const userId = session?.user?.id;
  const [items, setItems, cached] = useCachedState(`listings:${userId}`, NONE);
  const [fetching, setLoading] = useState(true);
  const loading = fetching && !cached;
  const [error, setError] = useState("");

  // Deleting: which item is asking "are you sure?", which one is saving,
  // and a message per item when the delete was refused.
  const [confirmId, setConfirmId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [itemErrors, setItemErrors] = useState({});

  const itemLoans = useItemLoans(items.map((item) => item.id));

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    setLoading(true);

    supabase
      .from("items")
      .select(
        "id, name, fee_per_day, photo_url, status, rejection_reason, created_at",
      )
      .eq("owner_id", userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (!active) return;
        if (fetchError) setError("Could not load your listings.");
        else {
          setError("");
          setItems(data || []);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, refreshKey, setItems]);

  const handleDelete = async (item) => {
    setDeletingId(item.id);
    setItemErrors((current) => ({ ...current, [item.id]: "" }));

    const { error: deleteError } = await supabase.rpc("delete_my_item", {
      p_item: String(item.id),
    });

    setDeletingId(null);
    setConfirmId(null);

    if (deleteError) {
      // P0001 = our own rule (e.g. "lent out"), already written in plain words.
      setItemErrors((current) => ({
        ...current,
        [item.id]:
          deleteError.code === "P0001"
            ? deleteError.message
            : "Could not delete this listing. Please try again.",
      }));
      return;
    }

    setItems((current) => current.filter((entry) => entry.id !== item.id));
  };

  return (
    <section className="listings" aria-label="Your listings">
      <h2>Your listings</h2>

      {loading && <SkeletonRows count={3} square className="sk-rows--flat" />}
      {error && <p className="listings-note listings-note--error">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="listings-note">You have not listed anything yet.</p>
      )}

      <Reveal as="ul" className="listings-list" step={8} noun="more listings">
        {items.map((item) => {
          const label =
            STATUS_LABELS[item.status] || STATUS_LABELS[ITEM_STATUS.PENDING];
          const availability = availabilityOf(itemLoans[String(item.id)]);
          const confirming = confirmId === item.id;
          const deleting = deletingId === item.id;

          return (
            <li key={item.id} className="listings-item">
              <Photo src={item.photo_url} className="listings-thumb" />
              <div className="listings-info">
                <strong>{item.name}</strong>
                <span className="listings-fee">
                  {formatFee(item.fee_per_day)}
                </span>
                <div className="listings-pills">
                  <span className={`listings-pill ${label.className}`}>
                    {label.text}
                  </span>
                  {availability.borrowed && (
                    <span className="listings-pill listings-pill--lent">
                      Lent out · {availabilityLabel(availability)}
                    </span>
                  )}
                </div>
                {item.status === ITEM_STATUS.REJECTED &&
                  item.rejection_reason && (
                    <p className="listings-reason">
                      Reason: {item.rejection_reason}
                    </p>
                  )}
                {itemErrors[item.id] && (
                  <p className="listings-reason" role="alert">
                    {itemErrors[item.id]}
                  </p>
                )}
              </div>

              <div className="listings-actions">
                {confirming ? (
                  <>
                    <span className="listings-confirm-text">
                      Delete this listing?
                    </span>
                    <button
                      type="button"
                      className="listings-btn listings-btn--danger"
                      onClick={() => handleDelete(item)}
                      disabled={deleting}
                    >
                      {deleting ? "Deleting..." : "Yes, delete"}
                    </button>
                    <button
                      type="button"
                      className="listings-btn"
                      onClick={() => setConfirmId(null)}
                      disabled={deleting}
                    >
                      Keep
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="listings-btn listings-btn--ghost"
                    aria-label={`Delete ${item.name}`}
                    onClick={() => setConfirmId(item.id)}
                    disabled={deletingId !== null}
                  >
                    Delete
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </Reveal>
    </section>
  );
}
