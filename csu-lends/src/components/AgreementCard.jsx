import { useState } from "react";
import { formatDay } from "../lib/chat";
import { askConfirm } from "../lib/confirm";
import LoanPhotos from "./LoanPhotos";
import Icon from "./Icon";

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

  const decline = async () => {
    const ok = await askConfirm({
      title: "Decline this agreement?",
      message: "The lender can send you a new one.",
      confirmText: "Decline",
      cancelText: "Go back",
      danger: true,
    });
    if (ok) run(() => onRespond(agreement, false));
  };

  return (
    <div className="agr" role="group" aria-label="Agreement">
      <div className="agr-top">
        <strong>Agreement</strong>
        <span className={`agr-pill ${status.className}`}>{proposed && !lending ? "Your answer needed" : status.text}</span>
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
            <span className="agr-check"><Icon name="check" /> Reviewed by the borrower {formatStamp(agreement.condition_reviewed_at)}</span>
          ) : (
            proposed && <span className="agr-check agr-check--wait">Not reviewed yet</span>
          )}
        </div>
        <p>{agreement.condition_notes || "No condition notes were given."}</p>
        <LoanPhotos paths={photos} label="Condition photo" />
        {!photos.length && <p className="agr-condition-none">No photos. You can ask for some in the chat.</p>}
      </div>

      {error && <p className="agr-error" role="alert">{error}</p>}

      <div className="agr-actions">
        {proposed && !lending && !reviewed && (
          <div className="agr-review">
            <p><strong>1 of 2</strong> · Read the condition{photos.length > 0 && " and open the photos"}.</p>
            <button
              type="button"
              className="agr-btn agr-btn--primary"
              disabled={busy}
              onClick={() => run(() => onReviewCondition(agreement))}
            >
              {busy ? "Saving..." : "Looks good, next"}
            </button>
          </div>
        )}

        {proposed && !lending && reviewed && (
          <div className="agr-review">
            <p><strong>2 of 2</strong> · Accept to confirm the loan.</p>
            <button
              type="button"
              className="agr-btn agr-btn--primary"
              disabled={busy}
              onClick={() => run(() => onRespond(agreement, true))}
            >
              {busy ? "Saving..." : "Accept agreement"}
            </button>
          </div>
        )}

        {proposed && !lending && (
            <button type="button" className="agr-btn agr-btn--plain" disabled={busy} onClick={decline}>
              Decline
            </button>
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
