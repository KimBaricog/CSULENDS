import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useCountdown from "../hooks/useCountdown";
import { useAppData } from "../context/AppData";
import { askConfirm } from "../lib/confirm";
import { MAX_MESSAGE, formatCountdown, prepareChatImage } from "../lib/chat";
import { agreementStage, loanProgress } from "../lib/loanProgress";
import { LoanProgress, NextStep } from "./LoanProgress";
import MessageBubble from "./MessageBubble";
import Avatar from "./Avatar";
import AgreementForm from "./AgreementForm";
import ReportModal from "./ReportModal";
import ReceiptModal from "./ReceiptModal";
import "./style/chat.css";
import Icon from "./Icon";

const POLL_MS = 8000;
const MESSAGE_COLUMNS = "id, sender_id, kind, body, image_path, agreement_id, is_auto, created_at";

const dayLabel = (value) =>
  new Date(value).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

// The temporary chat for one accepted loan.
// startAgreement: open the agreement form right away.
// request: the request (with item and borrower details). chat: { conversation_id, closes_at, returned_at }.
export default function ChatModal({ request, mode, chat, startAgreement = false, onClose, onAgreementChanged }) {
  const { session } = useSession();
  const userId = session?.user?.id;
  const { refreshChats } = useAppData();

  const conversationId = chat.conversation_id;
  const lending = mode === "lending";
  const otherName = (lending ? request.borrower?.full_name : request.item?.owner?.full_name) || "your classmate";
  const otherAvatar = lending ? request.borrower?.avatar_url : request.item?.owner?.avatar_url;

  const [messages, setMessages] = useState([]);
  const [agreements, setAgreements] = useState({});
  const [checkin, setCheckin] = useState(null);
  const [stepsLoaded, setStepsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [sendError, setSendError] = useState("");
  const [notice, setNotice] = useState("");
  const [showAgreementForm, setShowAgreementForm] = useState(startAgreement);
  const [reportFor, setReportFor] = useState(null);
  const [receipt, setReceipt] = useState(null);

  const listRef = useRef(null);
  const fileRef = useRef(null);

  const remaining = useCountdown(chat.closes_at);
  const ended = remaining !== null && remaining <= 0;
  const returned = Boolean(chat.returned_at);
  const otherFirstName = otherName.split(" ")[0];
  const otherDeleted = Boolean(chat.other_deleted);
  const locked = ended || otherDeleted; // reading only
  // Only once the item is back. The database checks this too.
  const canDelete =
    chat.can_delete && (returned || !["pending", "accepted"].includes(request.status));
  const progress =
    stepsLoaded && !returned && !ended
      ? loanProgress({
          request,
          lending,
          name: otherName.split(" ")[0],
          agreement: agreementStage(Object.values(agreements)),
          checkin,
        })
      : null;

  const mergeMessages = useCallback((incoming) => {
    setMessages((current) => {
      const map = new Map(current.map((m) => [m.id, m]));
      incoming.forEach((m) => map.set(m.id, m));
      return [...map.values()].sort((a, b) => a.id - b.id);
    });
  }, []);

  const loadMessages = useCallback(async () => {
    const { data, error } = await supabase
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("conversation_id", conversationId)
      .order("id", { ascending: true })
      .limit(300);
    if (error) setLoadError("Could not load the chat. Please close it and try again.");
    else {
      setLoadError("");
      mergeMessages(data || []);
    }
    setLoading(false);
  }, [conversationId, mergeMessages]);

  const loadAgreements = useCallback(async () => {
    const [{ data, error }, checkinResult] = await Promise.all([
      supabase.from("agreements").select("*").eq("request_id", request.id),
      supabase.from("loan_checkins").select("*").eq("request_id", request.id).maybeSingle(),
    ]);
    if (!checkinResult.error) setCheckin(checkinResult.data);
    if (error) return;
    const map = {};
    (data || []).forEach((a) => {
      map[a.id] = a;
    });
    setAgreements(map);
    if (!checkinResult.error) setStepsLoaded(true);
  }, [request.id]);

  // Load, then keep fresh: live updates when Realtime is on, and a gentle refresh as a safety net.
  useEffect(() => {
    loadMessages();
    loadAgreements();

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadMessages();
        loadAgreements();
      }
    }, POLL_MS);

    const channel = supabase
      .channel(`chat-${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          mergeMessages([payload.new]);
          if (payload.new.kind === "agreement" || payload.new.kind === "system") loadAgreements();
        }
      )
      .subscribe();

    return () => {
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [conversationId, loadMessages, loadAgreements, mergeMessages]);

  // Tell the database I have read the chat, and keep the view at the newest message.
  useEffect(() => {
    if (messages.length === 0) return;
    supabase.rpc("mark_conversation_read", { p_conversation: conversationId }).then(refreshChats, () => {});
    // Also clear this chat's notification, so the next new message can alert again.
    supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("kind", "message")
      .eq("request_id", request.id)
      .is("read_at", null)
      .then(() => {}, () => {});
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length, conversationId, refreshChats, request.id]);

  // Agreements and photos load after the messages and make the list taller:
  // stay at the newest message unless the student scrolled up.
  const atBottom = useRef(true);
  const stayAtBottom = useCallback(() => {
    if (atBottom.current && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, []);
  useEffect(stayAtBottom, [agreements, stepsLoaded, stayAtBottom]);

  const showAgreement = () => {
    const cards = listRef.current?.querySelectorAll(".msg-agreement") || [];
    cards[cards.length - 1]?.scrollIntoView({ behavior: "smooth", block: "end" });
  };

  // Escape closes the chat (when no popup is open on top), and the page behind stops scrolling.
  useEffect(() => {
    const handleKey = (e) => {
      // An "Are you sure?" popup on top handles its own Escape.
      if (document.querySelector(".confirm-overlay")) return;
      if (e.key === "Escape" && !showAgreementForm && !reportFor && !receipt) onClose();
    };
    document.addEventListener("keydown", handleKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previous;
    };
  }, [onClose, showAgreementForm, reportFor, receipt]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const startCooldown = () => {
    setCooldown(true);
    setTimeout(() => setCooldown(false), 1200);
  };

  const explain = (error, fallback) => (error.code === "P0001" ? error.message : fallback);

  const sendText = async () => {
    const body = text.trim();
    if (!body || sending || cooldown || locked) return;
    setSending(true);
    setSendError("");
    const { data, error } = await supabase.rpc("send_message", {
      p_conversation: conversationId,
      p_kind: "text",
      p_body: body,
      p_image_path: null,
    });
    setSending(false);
    if (error) return setSendError(explain(error, "Could not send. Please try again."));
    mergeMessages([data]);
    setText("");
    startCooldown();
  };

  const sendImage = async (file) => {
    if (!file || sending || locked) return;
    setSendError("");

    let prepared;
    try {
      prepared = await prepareChatImage(file);
    } catch (error) {
      return setSendError(error.message);
    }

    setSending(true);
    const path = `${conversationId}/${userId}/${crypto.randomUUID()}.${prepared.ext}`;
    const { error: uploadError } = await supabase.storage
      .from("chat-images")
      .upload(path, prepared.blob, { contentType: prepared.type, upsert: false });
    if (uploadError) {
      setSending(false);
      return setSendError("The photo could not be uploaded. Please try again.");
    }

    const { data, error } = await supabase.rpc("send_message", {
      p_conversation: conversationId,
      p_kind: "image",
      p_body: null,
      p_image_path: path,
    });
    if (error) {
      await supabase.storage.from("chat-images").remove([path]); // never leave a photo behind
      setSending(false);
      return setSendError(explain(error, "Could not send the photo. Please try again."));
    }
    setSending(false);
    mergeMessages([data]);
    startCooldown();
  };

  const refreshAfterAgreement = async () => {
    await Promise.all([loadMessages(), loadAgreements()]);
    if (onAgreementChanged) onAgreementChanged();
  };

  // These return null on success, or a message for the agreement card.
  const respond = async (agreement, accept) => {
    const { error } = await supabase.rpc("respond_agreement", { p_agreement: agreement.id, p_accept: accept });
    if (error) return explain(error, "Could not save. Please try again.");
    await refreshAfterAgreement();
    if (accept) setNotice("Agreement accepted. Your receipt is saved.");
    return null;
  };

  const cancelAgreement = async (agreement) => {
    const { error } = await supabase.rpc("cancel_agreement", { p_agreement: agreement.id });
    if (error) return explain(error, "Could not cancel. Please try again.");
    await refreshAfterAgreement();
    return null;
  };

  // The borrower confirms they reviewed the condition notes and photos.
  const reviewCondition = async (agreement) => {
    const { error } = await supabase.rpc("review_agreement_condition", { p_agreement: String(agreement.id) });
    if (error) return explain(error, "Could not save. Please try again.");
    await loadAgreements();
    setNotice("Condition reviewed. You can now accept the agreement.");
    return null;
  };

  const deleteChat = async () => {
    const ok = await askConfirm({
      title: "Delete this chat?",
      message: otherDeleted
        ? "Your receipt is kept."
        : `${otherFirstName} will be told. Your receipt is kept.`,
      confirmText: "Delete chat",
      cancelText: "Keep it",
      danger: true,
    });
    if (!ok) return;
    setSendError("");
    const { error } = await supabase.rpc("delete_my_chat", { p_conversation: String(conversationId) });
    if (error) return setSendError(explain(error, "Could not delete the chat. Please try again."));
    await refreshChats();
    onClose();
  };

  let lastDay = "";

  return (
    <div className="chat-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="chat" role="dialog" aria-modal="true" aria-labelledby="chat-title">
        <header className="chat-head">
          <div className="chat-head-who">
            <Avatar url={otherAvatar} name={otherName} size={40} />
            <div className="chat-head-text">
              <h2 id="chat-title">{otherName}</h2>
              <p>{request.item?.name}</p>
            </div>
          </div>
          <div className="chat-head-actions">
            {canDelete && (
              <button type="button" className="chat-delete" onClick={deleteChat}>
                <Icon name="trash" /> Delete
              </button>
            )}
            <button type="button" className="chat-close" onClick={onClose} aria-label="Close chat"><Icon name="close" /></button>
          </div>
        </header>

        {progress && (
          <div className="chat-steps">
            <LoanProgress step={progress.step} />
            <NextStep progress={progress}>
              {progress.action === "send-agreement" && (
                <button type="button" className="loansteps-btn" onClick={() => setShowAgreementForm(true)}>
                  Write agreement
                </button>
              )}
              {progress.action === "open-agreement" && (
                <button type="button" className="loansteps-btn" onClick={showAgreement}>
                  View agreement
                </button>
              )}
              {progress.yours && progress.step >= 2 && (
                <Link to={`/requests?tab=${mode}`} className="loansteps-btn" onClick={onClose}>
                  Go to request
                </Link>
              )}
            </NextStep>
          </div>
        )}

        {(ended || returned) && (
        <div className="chat-banner chat-banner--clock" role="status">
          {ended ? (
            <strong>This chat has ended and is being deleted.</strong>
          ) : (
            <>
              <strong>This chat will be deleted in {formatCountdown(remaining)}.</strong>
              <span>Save any photos you need. Your receipt stays in Requests.</span>
            </>
          )}
        </div>
        )}

        {otherDeleted && (
          <p className="chat-deleted" role="status">
            <Icon name="trash" /> {otherFirstName} deleted this chat. You can read it, but not reply.
          </p>
        )}

        {notice && <p className="chat-notice" role="status">{notice}</p>}

        <div
          className="chat-list"
          ref={listRef}
          aria-live="polite"
          onLoadCapture={stayAtBottom}
          onScroll={(e) => {
            const list = e.currentTarget;
            atBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
          }}
        >
          {!returned && !ended && (
            <p className="msg-system">You can delete this chat after the return. It is removed after 24 hours. Your receipt is kept.</p>
          )}
          {loading && <p className="chat-state">Loading...</p>}
          {loadError && <p className="chat-state chat-state--error" role="alert">{loadError}</p>}

          {messages.map((message) => {
            const label = dayLabel(message.created_at);
            const showDay = label !== lastDay;
            lastDay = label;
            return (
              <div key={message.id}>
                {showDay && <div className="chat-day">{label}</div>}
                <MessageBubble
                  message={message}
                  mine={message.sender_id === userId}
                  agreement={agreements[message.agreement_id]}
                  mode={mode}
                  onReport={setReportFor}
                  onRespond={respond}
                  onCancel={cancelAgreement}
                  onViewReceipt={setReceipt}
                  onReviewCondition={reviewCondition}
                />
              </div>
            );
          })}
        </div>

        {sendError && <p className="chat-error" role="alert">{sendError}</p>}

        <form
          className="chat-composer"
          onSubmit={(e) => {
            e.preventDefault();
            sendText();
          }}
        >
          <button
            type="button"
            className="chat-attach"
            aria-label="Send a photo"
            disabled={locked || sending}
            onClick={() => fileRef.current?.click()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 8h4l2-3h6l2 3h4v11H3z" />
                <circle cx="12" cy="13" r="3.5" />
              </g>
            </svg>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => {
              sendImage(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <textarea
            rows={1}
            maxLength={MAX_MESSAGE}
            value={text}
            placeholder={ended ? "This chat has ended" : otherDeleted ? "You can no longer reply" : "Write a message"}
            aria-label="Message"
            disabled={locked}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendText();
              }
            }}
          />
          <button type="submit" className="chat-send" disabled={!text.trim() || sending || cooldown || locked}>
            {sending ? "..." : "Send"}
          </button>
        </form>
        <p className="chat-hint">
          {text.length > 400 ? `${MAX_MESSAGE - text.length} characters left. ` : ""}
          Never send money online. Pay in cash at pickup.
        </p>
      </section>

      {showAgreementForm && (
        <AgreementForm
          request={request}
          onClose={() => setShowAgreementForm(false)}
          onSent={(options) => {
            // keepOpen: the agreement went out but its photos failed; the form shows why.
            if (!options?.keepOpen) setShowAgreementForm(false);
            refreshAfterAgreement();
          }}
        />
      )}

      {reportFor && (
        <ReportModal
          message={reportFor}
          onClose={() => setReportFor(null)}
          onDone={() => {
            setReportFor(null);
            setNotice("Report sent. An admin will review it.");
          }}
        />
      )}

      {receipt && <ReceiptModal agreement={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}
