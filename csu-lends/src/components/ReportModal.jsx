import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { REPORT_REASONS } from "../lib/chat";

// Report a message to the admins. The chat is kept until an admin has looked at it.
export default function ReportModal({ message, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!reason) return setError("Choose a reason.");
    setBusy(true);
    setError("");
    const { error: rpcError } = await supabase.rpc("report_message", {
      p_message: message.id,
      p_reason: reason,
      p_details: details.trim() || null,
    });
    setBusy(false);

    if (rpcError) {
      setError(rpcError.code === "P0001" ? rpcError.message : "Could not send the report. Please try again.");
      return;
    }
    onDone();
  };

  return (
    <div className="sheet-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="sheet" role="dialog" aria-modal="true" aria-labelledby="report-title" onSubmit={handleSubmit}>
        <h2 id="report-title">Report this message</h2>
        <p className="sheet-sub">An admin will review it. The chat is kept until then so the admin can see what happened.</p>

        <blockquote className="report-quote">
          {message.kind === "image" ? "Photo" : message.body}
        </blockquote>

        <fieldset className="report-reasons">
          <legend>What is the problem?</legend>
          {REPORT_REASONS.map((item) => (
            <label key={item.value}>
              <input type="radio" name="reason" value={item.value} checked={reason === item.value} onChange={() => setReason(item.value)} />
              {item.label}
            </label>
          ))}
        </fieldset>

        <label className="sheet-field">
          <span>Anything else we should know? <em>(optional)</em></span>
          <textarea rows={2} maxLength={300} value={details} onChange={(e) => setDetails(e.target.value)} />
        </label>

        {error && <p className="sheet-error" role="alert">{error}</p>}

        <div className="sheet-actions">
          <button type="submit" className="sheet-btn sheet-btn--danger" disabled={busy}>
            {busy ? "Sending..." : "Send report"}
          </button>
          <button type="button" className="sheet-btn sheet-btn--plain" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
