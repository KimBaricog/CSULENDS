import { useState } from "react";
import { formatDay } from "../lib/chat";
import LoanPhotos from "./LoanPhotos";

const STATUS = {
  proposed: { text: "Waiting for the borrower", className: "agr-pill--wait" },
  accepted: { text: "Accepted", className: "agr-pill--ok" },
  declined: { text: "Declined", className: "agr-pill--end" },
  cancelled: { text: "Cancelled", className: "agr-pill--end" },
};

const formatStamp = (value) =>
  new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

// The agreement shown inside the chat.
// The borrower first reviews the item's condition (notes and photos) and confirms it,
// then accepts. Accepting creates the receipt.
export default function AgreementCard({ agreement, mode, onRespond, onCancel, onViewReceipt, onReviewCondition }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!agreement) return <div className="agr agr--missing">Agreement</div>;

  const lending = mode === "lending";
  const status = STATUS[agreement.status] || STATUS.proposed;
  const proposed = agreement.status === "proposed";
  const reviewed = Boolean(agreement.condition_reviewed_at);
  const photos = agreement.condition_photos || [];

  const run = async (task) => {
    setBusy(true);
    setError("");
    const message = await task();
    if (message) setError(message);
    setBusy(false);
  };

  return (
    <div className="agr" role="group" aria-label="Agreement">
      <div className="agr-top">
        <strong>Agreement</strong>
        <span className={`agr-pill ${status.className}`}>{status.text}</span>
      </div>

      <dl className="agr-rows">
        <div><dt>Item</dt><dd>{agreement.item_name}</dd></div>
        <div><dt>Dates</dt><dd>{formatDay(agreement.start_date)} to {formatDay(agreement.end_date)}</dd></div>
        <div>
          <dt>Fee</dt>
          <dd>{agreement.total_fee > 0 ? `₱${agreement.total_fee} total, paid in cash at pickup` : "Free"}</dd>
        </div>
        {agreement.pickup_spot && <div><dt>Pickup spot</dt><dd>{agreement.pickup_spot}</dd></div>}
        {agreement.meeting_details && <div><dt>Meeting</dt><dd>{agreement.meeting_details}</dd></div>}
        {agreement.damage_terms && <div><dt>If damaged or lost</dt><dd>{agreement.damage_terms}</dd></div>}
      </dl>

      {/* The condition record: what the borrower has to review. */}
      <div className={`agr-condition ${reviewed ? "is-reviewed" : ""}`}>
        <div className="agr-condition-head">
          <strong>Item condition</strong>
          {reviewed ? (
            <span className="agr-check">✓ Reviewed by the borrower {formatStamp(agreement.condition_reviewed_at)}</span>
          ) : (
            proposed && <span className="agr-check agr-check--wait">Not reviewed yet</span>
          )}
        </div>
        <p>{agreement.condition_notes || "No condition notes were given."}</p>
        <LoanPhotos paths={photos} label="Condition photo" />
        {!photos.length && <p className="agr-condition-none">No condition photos. Ask for some in the chat if you need them.</p>}
      </div>

      {error && <p className="agr-error" role="alert">{error}</p>}

      <div className="agr-actions">
        {proposed && !lending && !reviewed && (
          <div className="agr-review">
            <p>
              Look at the notes and every photo. If something is unclear, ask in the chat first. You will check the
              item in person again at pickup.
            </p>
            <button
              type="button"
              className="agr-btn agr-btn--primary"
              disabled={busy}
              onClick={() => run(() => onReviewCondition(agreement))}
            >
              {busy ? "Saving..." : "I reviewed the item's condition"}
            </button>
          </div>
        )}

        {proposed && !lending && (
          <>
            <button
              type="button"
              className="agr-btn agr-btn--primary"
              disabled={busy || !reviewed}
              title={reviewed ? undefined : "Review the item's condition first"}
              onClick={() => run(() => onRespond(agreement, true))}
            >
              {busy && reviewed ? "Saving..." : "Accept agreement"}
            </button>
            <button type="button" className="agr-btn agr-btn--plain" disabled={busy} onClick={() => run(() => onRespond(agreement, false))}>
              Decline
            </button>
          </>
        )}

        {proposed && lending && (
          <>
            <p className="agr-wait">
              {reviewed
                ? "The borrower reviewed the condition. Waiting for them to accept."
                : "Waiting for the borrower to review the condition."}
            </p>
            <button type="button" className="agr-btn agr-btn--plain" disabled={busy} onClick={() => run(() => onCancel(agreement))}>
              Cancel agreement
            </button>
          </>
        )}

        {agreement.status === "accepted" && (
          <button type="button" className="agr-btn agr-btn--primary" onClick={() => onViewReceipt(agreement)}>
            View receipt {agreement.receipt_code}
          </button>
        )}
      </div>
    </div>
  );
}
