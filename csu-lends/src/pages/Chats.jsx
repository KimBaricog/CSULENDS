import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useCachedState from "../hooks/useCachedState";
import useCountdown from "../hooks/useCountdown";
import AppHeader from "../components/AppHeader";
import Photo from "../components/Photo";
import ChatModal from "../components/ChatModal";
import Avatar from "../components/Avatar";
import { ChatIcon } from "../components/HeaderIcons";
import { formatCountdown } from "../lib/chat";
import { useAppData } from "../context/AppData";
import "./style/chats.css";
import { HowSteps } from "../components/HowItWorks";
import { agreementStage, loanProgress } from "../lib/loanProgress";
import Reveal from "../components/Reveal";
import Icon from "../components/Icon";

const POLL_MS = 10000;

const FILTERS = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "borrowing", label: "Borrowing" },
  { key: "lending", label: "Lending" },
];

// Same columns Requests.jsx uses, so the select is known to work.
const REQUEST_SELECT =
  "id, item_id, borrower_id, start_date, end_date, total_fee, status, message, created_at, " +
  "item:items(name, photo_url, pickup_spot, fee_per_day, owner_id, owner:profiles!owner_id(full_name, avatar_url)), " +
  "borrower:profiles!borrower_id(full_name, program, avatar_url)";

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
  if (message.kind === "image") return <>{prefix}<Icon name="camera" /> Photo</>;
  if (message.kind === "agreement") return <><Icon name="document" /> Agreement</>;
  return `${prefix}${message.body || ""}`;
}

// Shows how long the chat has left once the item is returned.
function ChatTag({ chat }) {
  const remaining = useCountdown(chat.closes_at);
  if (!chat.returned_at && !chat.closes_at) return null;
  if (remaining !== null && remaining <= 0)
    return <span className="chats-tag chats-tag--ended">Ended</span>;
  return (
    <span className="chats-tag">
      Deleted in {remaining !== null ? formatCountdown(remaining) : "24 hours"}
    </span>
  );
}

const NONE = [];

export default function Chats() {
  const { session } = useSession();
  const userId = session?.user?.id;
  const { chats, chatsLoaded, refreshChats } = useAppData();

  const [rows, setRows, cached] = useCachedState(`chat-rows:${userId}`, NONE);
  const [fetching, setLoading] = useState(true);
  const loading = fetching && !cached;
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const openId = searchParams.get("open");

  // Keep the latest chats in a ref, and only reload when the set of chats changes.
  const chatsRef = useRef(chats);
  chatsRef.current = chats;
  const chatKey = Object.entries(chats || {})
    .map(
      ([requestId, c]) =>
        `${requestId}:${c.conversation_id}:${c.returned_at || ""}:${c.unread || 0}:${c.other_deleted ? 1 : 0}`,
    )
    .join(",");

  const load = useCallback(async () => {
    if (!userId || !chatsLoaded) return; // still finding out which chats are open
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

    // Latest message of every conversation, in one query, and how far each loan is.
    const conversationIds = requestIds.map((id) => current[id].conversation_id);
    const lastByConversation = {};
    const [{ data: messages }, agreements, checkins] = await Promise.all([
      supabase
        .from("messages")
        .select("id, conversation_id, sender_id, kind, body, created_at")
        .in("conversation_id", conversationIds)
        .order("id", { ascending: false })
        .limit(300),
      supabase
        .from("agreements")
        .select("request_id, status")
        .in("request_id", requestIds)
        .in("status", ["accepted", "proposed"]),
      supabase.from("loan_checkins").select("*").in("request_id", requestIds),
    ]);
    const stepsKnown = !agreements.error && !checkins.error;
    (messages || []).forEach((m) => {
      if (!lastByConversation[m.conversation_id])
        lastByConversation[m.conversation_id] = m;
    });

    const built = (requests || []).map((request) => {
      const chat = current[request.id];
      const lending = request.item?.owner_id === userId;
      const otherName =
        (lending
          ? request.borrower?.full_name
          : request.item?.owner?.full_name) || "Your classmate";
      const progress = stepsKnown
        ? loanProgress({
            request,
            lending,
            name: otherName.split(" ")[0],
            agreement: agreementStage(
              agreements.data.filter((a) => a.request_id === request.id),
            ),
            checkin: checkins.data.find((c) => c.request_id === request.id),
          })
        : null;
      return {
        request,
        chat,
        mode: lending ? "lending" : "borrowing",
        todo: progress?.yours ? progress.short : "",
        otherName,
        otherAvatar: lending
          ? request.borrower?.avatar_url
          : request.item?.owner?.avatar_url,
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
  }, [userId, chatsLoaded, setRows]);

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [load, chatKey]);

  // A chat notification links here with ?open=<request id>: open that chat once it has loaded.
  useEffect(() => {
    if (!openId || fetching) return;
    const row = rows.find((r) => String(r.request.id) === openId);
    if (row) setOpen({ request: row.request, chat: row.chat, mode: row.mode });
    setSearchParams({}, { replace: true });
  }, [openId, fetching, rows, setSearchParams]);

  const closeChat = () => {
    setOpen(null);
    refreshChats();
    load();
  };

  // Unread counts always come from the latest chats, so badges clear right after reading.
  const unreadOf = (row) => chats?.[row.request.id]?.unread || 0;

  const counts = useMemo(
    () => ({
      all: rows.length,
      unread: rows.filter((r) => (chats?.[r.request.id]?.unread || 0) > 0)
        .length,
      borrowing: rows.filter((r) => r.mode === "borrowing").length,
      lending: rows.filter((r) => r.mode === "lending").length,
    }),
    [rows, chats],
  );

  const visible = useMemo(() => {
    const words = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === "unread" && unreadOf(row) === 0) return false;
      if (filter === "borrowing" && row.mode !== "borrowing") return false;
      if (filter === "lending" && row.mode !== "lending") return false;
      if (!words) return true;
      return `${row.otherName} ${row.request.item?.name || ""}`
        .toLowerCase()
        .includes(words);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, filter, search, chats]);

  return (
    <div className="chats-page">
      <AppHeader showSearch={false} />

      <main className="chats-layout">
        <header className="chats-head">
          <div>
            <h1>Chats</h1>
            <p className="chats-subtitle">
              Plan your pickups and returns here.
            </p>
          </div>
          {counts.unread > 0 && (
            <span className="chats-unread-pill">{counts.unread} unread</span>
          )}
        </header>

        {rows.length > 0 && (
          <>
            <div className="chats-search">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <g
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-4-4" />
                </g>
              </svg>
              <input
                type="search"
                placeholder="Search by name or item"
                aria-label="Search chats"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div
              className="chats-filters"
              role="group"
              aria-label="Filter chats"
            >
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={filter === f.key ? "is-on" : ""}
                  aria-pressed={filter === f.key}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                  <span>{counts[f.key]}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {loading && (
          <ul className="chats-list" aria-busy="true" aria-label="Loading">
            {[0, 1, 2, 3].map((n) => (
              <li key={n} className="chats-skeleton">
                <span className="chats-skeleton-avatar" />
                <span className="chats-skeleton-lines">
                  <span />
                  <span />
                  <span />
                </span>
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p className="chats-state chats-state--error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && rows.length === 0 && (
          <div className="chats-state">
            <span className="chats-state-icon">
              <ChatIcon />
            </span>
            <h2>No chats yet</h2>
            <p>A chat opens once a request is accepted.</p>
            <HowSteps />
            <Link to="/browse" className="chats-action">
              Browse items
            </Link>
          </div>
        )}

        {!loading && !error && rows.length > 0 && visible.length === 0 && (
          <div className="chats-state">
            <h2>No matching chats</h2>
            <p>Try a different search or filter.</p>
            <button
              type="button"
              className="chats-action"
              onClick={() => {
                setFilter("all");
                setSearch("");
              }}
            >
              Show all chats
            </button>
          </div>
        )}

        {!loading && visible.length > 0 && (
          <Reveal as="ul" className="chats-list" step={8} ahead={80} resetKey={`${filter}-${search}`} noun="more chats">
            {visible.map((row) => {
              const { request, chat, mode, otherName, otherAvatar, last } = row;
              const unread = unreadOf(row);
              return (
                <li key={request.id}>
                  <button
                    type="button"
                    className={`chats-row ${unread > 0 ? "is-unread" : ""}`}
                    aria-label={
                      unread > 0 ? `${otherName}, ${unread} unread` : otherName
                    }
                    onClick={() => setOpen({ request, chat, mode })}
                  >
                    <Avatar url={otherAvatar} name={otherName} size={52} className="chats-avatar" />

                    <span className="chats-body">
                      <span className="chats-top">
                        <strong>{otherName}</strong>
                        {last && <time>{timeLabel(last.created_at)}</time>}
                      </span>
                      <span className="chats-item">
                        <em className={`chats-role chats-role--${mode}`}>
                          {mode === "lending" ? "Lending" : "Borrowing"}
                        </em>
                        {request.item?.name}
                      </span>
                      <span className="chats-previewrow">
                        <span className="chats-preview">
                          {previewText(last, userId)}
                        </span>
                        {unread > 0 && (
                          <span className="chats-badge">
                            {unread > 9 ? "9+" : unread}
                          </span>
                        )}
                      </span>
                      {row.todo && (
                        <span className="chats-tag chats-tag--todo">
                          Your turn: {row.todo}
                        </span>
                      )}
                      {chat.other_deleted && (
                        <span className="chats-tag chats-tag--ended">
                          {otherName.split(" ")[0]} deleted this chat
                        </span>
                      )}
                      <ChatTag chat={chat} />
                    </span>

                    {request.item?.photo_url && (
                      <Photo className="chats-thumb" src={request.item.photo_url} />
                    )}
                  </button>
                </li>
              );
            })}
          </Reveal>
        )}
      </main>

      {open && (
        <ChatModal
          request={open.request}
          mode={open.mode}
          chat={chats[open.request.id] || open.chat}
          onClose={closeChat}
          onAgreementChanged={load}
        />
      )}
    </div>
  );
}
