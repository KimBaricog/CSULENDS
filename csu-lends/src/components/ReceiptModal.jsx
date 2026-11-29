import { useEffect } from "react";
import { createPortal } from "react-dom";
import { formatDay } from "../lib/chat";
import "./style/receipt.css";

const formatStamp = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";

// The receipt that proves the agreement. It stays available after the chat is deleted.
export default function ReceiptModal({ agreement, onClose }) {
  useEffect(() => {
    const handleKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", handleKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const fingerprint = (agreement.receipt_hash || "").slice(0, 16).toUpperCase().replace(/(.{4})(?=.)/g, "$1 ");

  // Rendered straight into <body> so that "Print" shows only the receipt.
  return createPortal(
    <div className="receipt-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <article className="receipt" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
        <header className="receipt-head">
          <span className="receipt-brand">CSULends</span>
          <h2 id="receipt-title">Borrowing receipt</h2>
          <p className="receipt-code">{agreement.receipt_code}</p>
        </header>

        <dl className="receipt-rows">
          <div><dt>Lender</dt><dd>{agreement.lender_name}</dd></div>
          <div><dt>Borrower</dt><dd>{agreement.borrower_name}</dd></div>
          <div><dt>Item</dt><dd>{agreement.item_name}{agreement.item_condition ? ` (${agreement.item_condition})` : ""}</dd></div>
          <div><dt>Borrowing dates</dt><dd>{formatDay(agreement.start_date)} to {formatDay(agreement.end_date)}</dd></div>
          <div>
            <dt>Fee</dt>
            <dd>
              {agreement.total_fee > 0
                ? `₱${agreement.total_fee} (₱${agreement.fee_per_day} per day), paid in cash at pickup`
                : "Free"}
            </dd>
          </div>
          {agreement.pickup_spot && <div><dt>Pickup spot</dt><dd>{agreement.pickup_spot}</dd></div>}
          {agreement.meeting_details && <div><dt>Meeting</dt><dd>{agreement.meeting_details}</dd></div>}
          {agreement.condition_notes && <div><dt>Condition noted</dt><dd>{agreement.condition_notes}</dd></div>}
          {agreement.damage_terms && <div><dt>If damaged or lost</dt><dd>{agreement.damage_terms}</dd></div>}
          <div><dt>Proposed by lender</dt><dd>{formatStamp(agreement.proposed_at)}</dd></div>
          <div><dt>Accepted by borrower</dt><dd>{formatStamp(agreement.responded_at)}</dd></div>
        </dl>

        <p className="receipt-fingerprint">
          Verification code <strong>{fingerprint}</strong>
        </p>
        <p className="receipt-note">
          This receipt records an agreement between two students. CSULends does not handle payments or guarantee
          items. Keep it as proof of your agreement.
        </p>

        <div className="receipt-actions">
          <button type="button" className="receipt-btn receipt-btn--primary" onClick={() => window.print()}>
            Print or save as PDF
          </button>
          <button type="button" className="receipt-btn receipt-btn--plain" onClick={onClose}>Close</button>
        </div>
      </article>
    </div>,
    document.body
  );
}
