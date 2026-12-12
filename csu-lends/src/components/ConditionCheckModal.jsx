import { useEffect, useState } from "react";
import LoanPhotos from "./LoanPhotos";
import "./style/chat.css"; // shared popup ("sheet") styles

// In-person check at pickup (borrower) or return (lender): compare the item in
// front of you with the condition saved in the agreement, then confirm or report.
// onConfirm / onProblem return null on success, or a message to show.
export default function ConditionCheckModal({
  title,
  intro,
  agreement,
  confirmLabel,
  problemLabel,
  onConfirm,
  onProblem,
  onClose,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const handleKey = (e) => e.key === "Escape" && !busy && onClose();
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose, busy]);

  const run = async (task) => {
    setBusy(true);
    setError("");
    const message = await task();
    if (message) {
      setError(message);
      setBusy(false);
    }
  };

  const photos = agreement?.condition_photos || [];

  return (
    <div className="sheet-overlay" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="condcheck-title">
        <h2 id="condcheck-title">{title}</h2>
        <p className="sheet-sub">{intro}</p>

        <div className="agr-condition">
          <div className="agr-condition-head">
            <strong>Condition in the agreement</strong>
            {agreement?.receipt_code && <span className="agr-check agr-check--plain">Receipt {agreement.receipt_code}</span>}
          </div>
          <p>{agreement?.condition_notes || "No condition notes were given."}</p>
          <LoanPhotos paths={photos} label="Condition photo" />
          {!photos.length && <p className="agr-condition-none">No condition photos were added.</p>}
        </div>

        <label className="condcheck-confirm">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <span>I checked the item in person against these notes and photos.</span>
        </label>

        {error && <p className="sheet-error" role="alert">{error}</p>}

        <div className="sheet-actions sheet-actions--stack">
          <button
            type="button"
            className="sheet-btn sheet-btn--primary"
            disabled={busy || !checked}
            onClick={() => run(onConfirm)}
          >
            {busy ? "Saving..." : confirmLabel}
          </button>
          <button type="button" className="sheet-btn sheet-btn--soft-danger" disabled={busy} onClick={() => run(onProblem)}>
            {problemLabel}
          </button>
          <button type="button" className="sheet-btn sheet-btn--plain" disabled={busy} onClick={onClose}>
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
