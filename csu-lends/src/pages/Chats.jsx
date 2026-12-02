import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import AppHeader from "../components/AppHeader";
import ChatModal from "../components/ChatModal";
import { useAppData } from "../context/AppData";
import "./style/chats.css";

const POLL_MS = 10000;

// Same columns Requests.jsx uses, so the select is known to work.
const REQUEST_SELECT =
  "id, item_id, borrower_id, start_date, end_date, total_fee, status, message, created_at, " +
  "item:items(name, photo_url, pickup_spot, fee_per_day, owner_id, owner:profiles!owner_id(full_name)), " +
  "borrower:profiles!borrower_id(full_name, program)";

function timeLabel(value) {
  const date = new Date(value);
  if (date.toDateString() === new Date().toDateString())
    return date.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function previewText(message, userId) {
  if (!message) return "No messages yet. Say hi!";
  const prefix = message.sender_id === userId ? "You: " : "";
  if (message.kind === "image") return `${prefix}📷 Photo`;
  if (message.kind === "agreement") return "📄 Agreement";
  return `${prefix}${message.body || ""}`;
}

export default function Chats() {
  const { session } = useSession();
  const userId = session?.user?.id;
  const { chats, refreshChats } = useAppData();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);

  // Keep the latest chats in a ref, and only reload when the set of chats changes.
  const chatsRef = useRef(chats);
  chatsRef.current = chats;
  const chatKey = Object.entries(chats || {})
    .map(
      ([requestId, c]) =>
        `${requestId}:${c.conversation_id}:${c.returned_at || ""}`,
    )
    .join(",");

  const load = useCallback(async () => {
    if (!userId) return;
    const current = chatsRef.current || {};
    const requestIds = Object.keys(current).map(Number);

    if (requestIds.length === 0) {
      setRows([]);
      setLoading(false);
      return;
    }

    const { data: requests, error: requestError } = await supabase
      .from("borrow_requests")
      .select(REQUEST_SELECT)
      .in("id", requestIds);

    if (requestError) {
      console.error("Could not load chats:", requestError);
      setError(
        `Could not load your chats (${requestError.code || "error"}). Please refresh the page.`,
      );
      setLoading(false);
      return;
    }

    // Latest message of every conversation, in one query.
    const conversationIds = requestIds.map((id) => current[id].conversation_id);
    const lastByConversation = {};
    const { data: messages } = await supabase
      .from("messages")
      .select("id, conversation_id, sender_id, kind, body, created_at")
      .in("conversation_id", conversationIds)
      .order("id", { ascending: false })
      .limit(300);
    (messages || []).forEach((m) => {
      if (!lastByConversation[m.conversation_id])
        lastByConversation[m.conversation_id] = m;
    });

    const built = (requests || []).map((request) => {
      const chat = current[request.id];
      const lending = request.item?.owner_id === userId;
      return {
        request,
        chat,
        mode: lending ? "lending" : "borrowing",
        otherName:
          (lending
            ? request.borrower?.full_name
            : request.item?.owner?.full_name) || "Your classmate",
        last: lastByConversation[chat.conversation_id] || null,
      };
    });

    built.sort(
      (a, b) =>
        new Date(b.last?.created_at || 0).getTime() -
        new Date(a.last?.created_at || 0).getTime(),
    );

    setRows(built);
    setError("");
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [load, chatKey]);

  const closeChat = () => {
    setOpen(null);
    refreshChats();
    load();
  };

  return (
    <div className="chats-page">
      <AppHeader showSearch={false} />
      <main className="chats-layout">
        <h1>Chats</h1>
        <p className="chats-subtitle">
          Your conversations about borrowed and lent items.
        </p>

        {loading && <p className="chats-state">Loading...</p>}
        {error && (
          <p className="chats-state chats-state--error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && rows.length === 0 && (
          <div className="chats-state">
            <h2>No chats yet</h2>
            <p>A chat opens when a lender accepts a request.</p>
            <Link to="/browse" className="chats-action">
              Browse items
            </Link>
          </div>
        )}

        <ul className="chats-list">
          {rows.map(({ request, chat, mode, otherName, last }) => {
            const ended =
              chat.closes_at && new Date(chat.closes_at) <= new Date();
            return (
              <li key={request.id}>
                <button
                  type="button"
                  className="chats-row"
                  onClick={() => setOpen({ request, chat, mode })}
                >
                  <span className="chats-avatar" aria-hidden="true">
                    {otherName.trim()[0]?.toUpperCase() || "?"}
                  </span>

                  <span className="chats-body">
                    <span className="chats-top">
                      <strong>{otherName}</strong>
                      {last && <time>{timeLabel(last.created_at)}</time>}
                    </span>
                    <span className="chats-item">
                      {request.item?.name} ·{" "}
                      {mode === "lending" ? "You lend" : "You borrow"}
                    </span>
                    <span className="chats-preview">
                      {previewText(last, userId)}
                    </span>
                    {ended ? (
                      <span className="chats-tag chats-tag--ended">Ended</span>
                    ) : chat.returned_at ? (
                      <span className="chats-tag">Returned · closing soon</span>
                    ) : null}
                  </span>

                  {request.item?.photo_url && (
                    <img
                      className="chats-thumb"
                      src={request.item.photo_url}
                      alt=""
                      loading="lazy"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </main>

      {open && (
        <ChatModal
          request={open.request}
          mode={open.mode}
          chat={open.chat}
          onClose={closeChat}
          onAgreementChanged={load}
        />
      )}
    </div>
  );
}
