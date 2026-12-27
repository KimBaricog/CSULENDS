import { useEffect, useRef } from "react";
import "./style/confirm.css";

// Without cancelText it is a message with one button.
// The look of the app's "Are you sure?" dialog. Open it with askConfirm() from lib/confirm.jsx.
export default function ConfirmDialog({ title, message, confirmText, cancelText, danger, onDone }) {
  const confirmRef = useRef(null);
  const cancelRef = useRef(null);

  useEffect(() => {
    // For risky actions, start on the safe choice so a stray Enter does nothing harmful.
    (danger ? cancelRef : confirmRef).current?.focus();
    const onKey = (e) => e.key === "Escape" && onDone(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone, danger]);

  return (
    <div className="confirm-overlay" onMouseDown={(e) => e.target === e.currentTarget && onDone(false)}>
      <div
        className="confirm-box"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={message ? "confirm-message" : undefined}
      >
        <h2 id="confirm-title">{title}</h2>
        {message && <p id="confirm-message">{message}</p>}
        <div className="confirm-actions">
          {cancelText && (
            <button ref={cancelRef} type="button" className="confirm-btn" onClick={() => onDone(false)}>
              {cancelText}
            </button>
          )}
          <button
            ref={confirmRef}
            type="button"
            className={`confirm-btn ${danger ? "confirm-btn--danger" : "confirm-btn--primary"}`}
            onClick={() => onDone(true)}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
