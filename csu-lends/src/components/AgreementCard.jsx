import { useState } from "react";
import { formatDay } from "../lib/chat";

const STATUS = {
  proposed: { text: "Waiting for the borrower", className: "agr-pill--wait" },
  accepted: { text: "Accepted", className: "agr-pill--ok" },
  declined: { text: "Declined", className: "agr-pill--end" },
  cancelled: { text: "Cancelled", className: "agr-pill--end" },
};

// The agreement shown inside the chat. The borrower accepts it; accepting creates the receipt.
export default function AgreementCard({ agreement, mode, onRespond, onCancel, onViewReceipt }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!agreement) return <div className="agr agr--missing">Agreement</div>;

  const lending = mode === "lending";
  const status = STATUS[agreement.status] || STATUS.proposed;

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
        {agreement.condition_notes && <div><dt>Condition</dt><dd>{agreement.condition_notes}</dd></div>}
        {agreement.damage_terms && <div><dt>If damaged or lost</dt><dd>{agreement.damage_terms}</dd></div>}
      </dl>

      {error && <p className="agr-error" role="alert">{error}</p>}

      <div className="agr-actions">
        {agreement.status === "proposed" && !lending && (
          <>
            <button type="button" className="agr-btn agr-btn--primary" disabled={busy} onClick={() => run(() => onRespond(agreement, true))}>
              {busy ? "Saving..." : "Accept agreement"}
            </button>
            <button type="button" className="agr-btn agr-btn--plain" disabled={busy} onClick={() => run(() => onRespond(agreement, false))}>
              Decline
            </button>
          </>
        )}

        {agreement.status === "proposed" && lending && (
          <button type="button" className="agr-btn agr-btn--plain" disabled={busy} onClick={() => run(() => onCancel(agreement))}>
            Cancel agreement
          </button>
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
