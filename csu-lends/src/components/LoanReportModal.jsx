import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { removeLoanPhotos, uploadLoanPhotos } from "../lib/loanPhotos";
import { LoanPhotoPicker } from "./LoanPhotos";
import { LOAN_REPORT_REASONS, REASONS_FOR } from "../lib/loanReports";
import "./style/chat.css"; // shared popup ("sheet") styles

const MAX_REPORT_PHOTOS = 3;

// Report a problem with a loan to the admins. role: "borrower" | "lender".
// canSayNotReceived: also offer "I did not get the item".
// onDone() runs after the report is saved.
export default function LoanReportModal({ request, role, defaultReason, intro, canSayNotReceived, onClose, onDone }) {
  const reasons = canSayNotReceived ? ["not_received", ...REASONS_FOR[role]] : REASONS_FOR[role];
  const [reason, setReason] = useState(defaultReason || reasons[0]);
  const [details, setDetails] = useState("");
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleKey = (e) => e.key === "Escape" && !busy && onClose();
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose, busy]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (details.trim().length < 5) return setError("Tell us what happened, in a sentence or two.");

    setBusy(true);
    let paths = [];
    try {
      paths = await uploadLoanPhotos(request.id, photos, "reports");
    } catch (uploadError) {
      setBusy(false);
      return setError(uploadError.message);
    }

    const { error: rpcError } = await supabase.rpc("report_loan_problem", {
      p_request: request.id,
      p_reason: reason,
      p_details: details.trim(),
      p_photos: paths,
    });
    if (rpcError) {
      await removeLoanPhotos(paths);
      setBusy(false);
      return setError(rpcError.code === "P0001" ? rpcError.message : "Could not send the report. Please try again.");
    }
    onDone();
  };

  return (
    <div className="sheet-overlay" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form className="sheet" role="dialog" aria-modal="true" aria-labelledby="loan-report-title" onSubmit={handleSubmit}>
        <h2 id="loan-report-title">Report a problem</h2>
        <p className="sheet-sub">
          {intro ||
            "An admin will look at your report, the agreement, the condition photos and the check-ins, and contact you both."}
        </p>

        <fieldset className="sheet-field sheet-reasons">
          <legend>What happened?</legend>
          {reasons.map((key) => (
            <label key={key} className="sheet-reason">
              <input type="radio" name="loan-reason" value={key} checked={reason === key} onChange={() => setReason(key)} />
              <span>{LOAN_REPORT_REASONS[key]}</span>
            </label>
          ))}
        </fieldset>

        <label className="sheet-field">
          <span>Details</span>
          <textarea
            rows={3}
            maxLength={1000}
            required
            placeholder="What is different, missing or wrong? When did it happen?"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        </label>

        <div className="sheet-field">
          <span>
            Photos <em>(optional, up to {MAX_REPORT_PHOTOS})</em>
          </span>
          <LoanPhotoPicker files={photos} onChange={setPhotos} max={MAX_REPORT_PHOTOS} />
        </div>

        {error && <p className="sheet-error" role="alert">{error}</p>}

        <div className="sheet-actions">
          <button type="submit" className="sheet-btn sheet-btn--primary" disabled={busy}>
            {busy ? "Sending..." : "Send report"}
          </button>
          <button type="button" className="sheet-btn sheet-btn--plain" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
