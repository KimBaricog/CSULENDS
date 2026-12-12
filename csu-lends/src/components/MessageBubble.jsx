import AgreementCard from "./AgreementCard";
import ChatImage from "./ChatImage";

// One item in the chat: a message, a photo, a notice from the system, or an agreement.
export default function MessageBubble({ message, mine, agreement, mode, onReport, onRespond, onCancel, onViewReceipt, onReviewCondition }) {
  if (message.kind === "system") {
    return <div className="msg-system" role="note">{message.body}</div>;
  }

  if (message.kind === "agreement") {
    return (
      <div className="msg-agreement">
        <AgreementCard
          agreement={agreement}
          mode={mode}
          onRespond={onRespond}
          onCancel={onCancel}
          onViewReceipt={onViewReceipt}
          onReviewCondition={onReviewCondition}
        />
      </div>
    );
  }

  const time = new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <div className={`msg ${mine ? "msg--mine" : "msg--theirs"}`}>
      <div className="msg-bubble">
        {message.kind === "image" ? <ChatImage path={message.image_path} /> : <p>{message.body}</p>}
      </div>
      <div className="msg-meta">
        {message.is_auto && <span className="msg-auto">Automatic reply</span>}
        <span>{time}</span>
        {!mine && (
          <button type="button" className="msg-report" onClick={() => onReport(message)}>
            Report
          </button>
        )}
      </div>
    </div>
  );
}
