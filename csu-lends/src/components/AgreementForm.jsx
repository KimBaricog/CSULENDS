import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { formatDay } from "../lib/chat";
import { removeLoanPhotos, uploadLoanPhotos } from "../lib/loanPhotos";
import { LoanPhotoPicker } from "./LoanPhotos";

const MAX_CONDITION_PHOTOS = 4;

// The lender fills this in to send an agreement. The loan details come from the request.
export default function AgreementForm({ request, onClose, onSent }) {
  const [meeting, setMeeting] = useState("");
  const [condition, setCondition] = useState("");
  const [damage, setDamage] = useState("");
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (condition.trim().length < 5) {
      setError("Describe the condition of the item, so the borrower knows what to expect.");
      return;
    }
    setBusy(true);

    // 1. Upload the condition photos first.
    let paths = [];
    try {
      paths = await uploadLoanPhotos(request.id, photos, "condition");
    } catch (uploadError) {
      setBusy(false);
      setError(uploadError.message);
      return;
    }

    // 2. Send the agreement.
    const { error: rpcError } = await supabase.rpc("propose_agreement", {
      p_request: request.id,
      p_meeting: meeting.trim() || null,
      p_condition: condition.trim(),
      p_damage: damage.trim() || null,
    });

    if (rpcError) {
      await removeLoanPhotos(paths);
      setBusy(false);
      setError(rpcError.code === "P0001" ? rpcError.message : "Could not send the agreement. Please try again.");
      return;
    }

    // 3. Attach the photos to the agreement that was just sent.
    if (paths.length) {
      const { data: rows } = await supabase
        .from("agreements")
        .select("id")
        .eq("request_id", request.id)
        .eq("status", "proposed")
        .order("id", { ascending: false })
        .limit(1);
      const agreementId = rows?.[0]?.id;
      const { error: photoError } = agreementId
        ? await supabase.rpc("set_agreement_photos", { p_agreement: String(agreementId), p_paths: paths })
        : { error: true };
      if (photoError) {
        await removeLoanPhotos(paths);
        setBusy(false);
        setError("The agreement was sent, but the photos could not be attached. Send them in the chat instead.");
        onSent({ keepOpen: true });
        return;
      }
    }

    setBusy(false);
    onSent();
  };

  return (
    <div className="sheet-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="sheet" role="dialog" aria-modal="true" aria-labelledby="agr-form-title" onSubmit={handleSubmit}>
        <h2 id="agr-form-title">Send an agreement</h2>
        <p className="sheet-sub">
          When {request.borrower?.full_name || "the borrower"} accepts, it becomes a receipt that both of you keep,
          even after this chat is deleted.
        </p>

        <ul className="sheet-facts">
          <li><span>Item</span><strong>{request.item?.name}</strong></li>
          <li><span>Dates</span><strong>{formatDay(request.start_date)} to {formatDay(request.end_date)}</strong></li>
          <li>
            <span>Fee</span>
            <strong>{request.total_fee > 0 ? `₱${request.total_fee}, paid in cash at pickup` : "Free"}</strong>
          </li>
          <li><span>Pickup spot</span><strong>{request.item?.pickup_spot}</strong></li>
        </ul>

        <label className="sheet-field">
          <span>Meeting time and place <em>(optional)</em></span>
          <input type="text" maxLength={150} placeholder="e.g. Library lobby, Friday 3 PM" value={meeting} onChange={(e) => setMeeting(e.target.value)} />
        </label>

        <label className="sheet-field">
          <span>Condition of the item</span>
          <textarea
            rows={3}
            maxLength={300}
            required
            placeholder="e.g. Small scratch on the handle, cover and charger included, works fine"
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
          />
        </label>

        <div className="sheet-field">
          <span>
            Condition photos <em>(recommended, up to {MAX_CONDITION_PHOTOS})</em>
          </span>
          <LoanPhotoPicker files={photos} onChange={setPhotos} max={MAX_CONDITION_PHOTOS} />
          <small className="sheet-hint">
            Show any scratches, marks or missing parts. The borrower reviews these before accepting, and they are
            saved with the receipt.
          </small>
        </div>

        <label className="sheet-field">
          <span>If it is damaged or lost <em>(optional)</em></span>
          <textarea rows={2} maxLength={300} placeholder="e.g. The borrower repairs or replaces it" value={damage} onChange={(e) => setDamage(e.target.value)} />
        </label>

        {error && <p className="sheet-error" role="alert">{error}</p>}

        <div className="sheet-actions">
          <button type="submit" className="sheet-btn sheet-btn--primary" disabled={busy}>
            {busy ? "Sending..." : "Send agreement"}
          </button>
          <button type="button" className="sheet-btn sheet-btn--plain" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
