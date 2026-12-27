import { useState } from "react";
import { Link } from "react-router-dom";
import { formatFee } from "../lib/itemOptions";
import TrustCard from "./TrustCard";
import LoanSteps from "./LoanSteps";
import useCountdown from "../hooks/useCountdown";
import { formatCountdown } from "../lib/chat";
import { dueLabel, isOut, loanProgress } from "../lib/loanProgress";
import "./style/requestcard.css";
import { askConfirm } from "../lib/confirm";
import Photo from "./Photo";

const STATUS = {
  pending: { text: "Waiting for reply", className: "reqcard-pill--pending" },
  accepted: { text: "Accepted", className: "reqcard-pill--accepted" },
  declined: { text: "Declined", className: "reqcard-pill--ended" },
  cancelled: { text: "Cancelled", className: "reqcard-pill--ended" },
  returned: { text: "Returned", className: "reqcard-pill--ended" },
};

const formatDay = (value) =>
  new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

// Small line that counts down to the moment a finished loan's chat is deleted.
function ChatCountdown({ closesAt }) {
  const remaining = useCountdown(closesAt);
  if (remaining === null) return null;
  return (
    <p className="reqcard-clock" role="status">
      {remaining > 0 ? `Chat will be deleted in ${formatCountdown(remaining)}.` : "Chat is being deleted."}
    </p>
  );
}

// One request. mode is "borrowing" (I asked for someone's item) or "lending" (someone asked for mine).
// onChangeStatus(request, newStatus) returns null on success, or an error message.
// receipt: the accepted agreement. agreementSent: one is waiting for the borrower's answer.
// stepsKnown: false while the agreement and check-ins are still loading.
// checkin / onCheckin / onOpenCheck / onReport drive the safe-handover steps (see LoanSteps).
export default function RequestCard({
  request,
  mode,
  onChangeStatus,
  summary,
  myReview,
  onRate,
  chat,
  onOpenChat,
  receipt,
  agreementSent,
  stepsKnown = true,
  stepsFailed = false,
  onOpenReceipt,
  checkin,
  onCheckin,
  onRemind,
  onOpenCheck,
  onReport,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const item = request.item;
  const status = STATUS[request.status] || STATUS.pending;
  const lending = mode === "lending";

  const otherPerson = lending ? request.borrower : item?.owner;
  const otherName = otherPerson?.full_name || "A classmate";
  const otherId = lending ? request.borrower_id : item?.owner_id;
  const firstName = otherName.split(" ")[0];

  const progress = loanProgress({
    request,
    lending,
    name: firstName,
    agreement: receipt ? "accepted" : agreementSent ? "sent" : "none",
    checkin,
  });
  const loadingSteps = request.status === "accepted" && !stepsKnown;
  const due = isOut(request, checkin) ? dueLabel(request) : null;
  const canChat = Boolean(chat && onOpenChat && (request.status === "accepted" || request.status === "returned"));

  const change = async (newStatus, question) => {
    if (question && !(await askConfirm(question))) return;
    setBusy(true);
    setError("");
    const message = await onChangeStatus(request, newStatus);
    if (message) setError(message);
    setBusy(false);
  };

  return (
    <article className="reqcard">
      {item?.photo_url ? (
        <Photo src={item.photo_url} className="reqcard-photo" />
      ) : (
        <div className="reqcard-photo reqcard-photo--empty" aria-hidden="true" />
      )}

      <div className="reqcard-body">
        <div className="reqcard-top">
          <h2>{item?.name || "Item no longer available"}</h2>
          <span className={`reqcard-pill ${due?.late ? "reqcard-pill--late" : status.className}`}>
            {due ? due.text : lending && request.status === "pending" ? "New request" : status.text}
          </span>
        </div>

        <p className="reqcard-person">
          {lending ? "Requested by" : "Owner:"}{" "}
          {otherId ? (
            <Link to={`/students/${otherId}`} className="reqcard-link"><strong>{otherName}</strong></Link>
          ) : (
            <strong>{otherName}</strong>
          )}
          {lending && otherPerson?.program ? ` · ${otherPerson.program}` : ""}
        </p>

        <TrustCard compact role={lending ? "borrower" : "lender"} summary={summary} />

        <p className="reqcard-dates">
          {formatDay(request.start_date)} to {formatDay(request.end_date)}
          <span>
            {request.total_fee > 0 ? `₱${request.total_fee} total` : "Free"}
            {item && request.total_fee > 0 && ` (${formatFee(item.fee_per_day)})`}
          </span>
        </p>

        {request.message && <p className="reqcard-message">“{request.message}”</p>}
      </div>

      {/* Full card width, so steps and buttons are not squeezed beside the photo on phones. */}
      <div className="reqcard-footer">
        {chat?.returned_at && <ChatCountdown closesAt={chat.closes_at} />}

        {loadingSteps && onCheckin && (
          <p className="reqcard-stepsnote" role="status">
            {stepsFailed ? "Could not load the next step. Please refresh the page." : "Loading next step..."}
          </p>
        )}

        {progress && !loadingSteps && onCheckin && (
          <LoanSteps
            request={request}
            lending={lending}
            name={firstName}
            progress={progress}
            checkin={checkin}
            onCheckin={(step) => onCheckin(request, step)}
            onRemind={onRemind && (() => onRemind(request))}
            onOpenCheck={(kind) => onOpenCheck(request, kind)}
            onOpenChat={canChat ? (startAgreement) => onOpenChat(request, startAgreement) : undefined}
            onReport={(reason) => onReport(request, reason)}
          />
        )}

        {error && <p className="reqcard-error" role="alert">{error}</p>}

        <div className="reqcard-actions">
          {canChat && (
            <button type="button" className="reqcard-btn reqcard-btn--chat" onClick={() => onOpenChat(request)}>
              Chat with {firstName}
              {chat.unread > 0 && <span className="reqcard-unread">{chat.unread}</span>}
            </button>
          )}

          {receipt && onOpenReceipt && (
            <button type="button" className="reqcard-btn reqcard-btn--plain" onClick={() => onOpenReceipt(receipt)}>
              View receipt
            </button>
          )}

          {!lending && request.status === "pending" && (
            <button
              type="button"
              className="reqcard-btn reqcard-btn--plain"
              disabled={busy}
              onClick={() => change("cancelled", { title: "Cancel this request?", message: "The owner will see that you cancelled.", confirmText: "Cancel request", cancelText: "Keep it", danger: true })}
            >
              Cancel request
            </button>
          )}

          {lending && request.status === "pending" && (
            <>
              <button type="button" className="reqcard-btn reqcard-btn--primary" disabled={busy} onClick={() => change("accepted")}>
                {busy ? "Saving..." : "Accept"}
              </button>
              <button
                type="button"
                className="reqcard-btn reqcard-btn--danger"
                disabled={busy}
                onClick={() => change("declined", { title: "Decline this request?", message: "The borrower will be told, and the dates open up for others.", confirmText: "Decline", cancelText: "Keep it", danger: true })}
              >
                Decline
              </button>
            </>
          )}

          {/* Without the check-in steps (e.g. on another page), keep the plain button. */}
          {lending && request.status === "accepted" && !onCheckin && (
            <button
              type="button"
              className="reqcard-btn reqcard-btn--primary"
              disabled={busy}
              onClick={() => change("returned", { title: "Mark this item as returned?", message: "Only do this once the item is back with you.", confirmText: "Mark returned" })}
            >
              {busy ? "Saving..." : "Mark as returned"}
            </button>
          )}

          {request.status === "returned" && onRate && (
            myReview ? (
              <div className="reqcard-rated">
                <span>You rated {firstName} <strong>★ {myReview.rating}</strong></span>
                <button type="button" onClick={() => onRate(request)}>Change</button>
              </div>
            ) : (
              <button type="button" className="reqcard-btn reqcard-btn--rate" onClick={() => onRate(request)}>
                ★ Rate {firstName}
              </button>
            )
          )}
        </div>
      </div>
    </article>
  );
}
