import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppHeader from "../components/AppHeader";
import { useAppData } from "../context/AppData";
import useReveal from "../hooks/useReveal";
import ShowMore from "../components/ShowMore";
import { SkeletonRows } from "../components/Skeleton";
import {
  BellIcon,
  ChatIcon,
  RequestsIcon,
  ShieldIcon,
  PlusIcon,
  DocIcon,
  StarIcon,
} from "../components/HeaderIcons";
import "./style/notificationspage.css";

// Picks an icon and a color tone from the notification kind.
function iconFor(kind = "") {
  const k = kind.toLowerCase();
  if (k.includes("chat") || k.includes("message"))
    return { Icon: ChatIcon, tone: "blue" };
  if (k.includes("agreement") || k.includes("receipt"))
    return { Icon: DocIcon, tone: "violet" };
  if (k.includes("review") || k.includes("rating"))
    return { Icon: StarIcon, tone: "amber" };
  if (k.includes("verif")) return { Icon: ShieldIcon, tone: "green" };
  if (k.includes("item") || k.includes("listing"))
    return { Icon: PlusIcon, tone: "lime" };
  if (k.includes("request") || k.includes("borrow") || k.includes("return"))
    return { Icon: RequestsIcon, tone: "lime" };
  return { Icon: BellIcon, tone: "gray" };
}

function timeAgo(value) {
  const diff = Date.now() - new Date(value).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function groupLabel(value) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return "Earlier";
}

export default function Notifications() {
  const navigate = useNavigate();
  const { notifications, notificationsLoaded, unreadNotifications, markRead, markAllRead } =
    useAppData();
  const [filter, setFilter] = useState("all");

  const openItem = (item) => {
    markRead(item.id);
    navigate(item.link || "/requests");
  };

  const shown = useMemo(
    () => (filter === "unread" ? notifications.filter((n) => !n.read_at) : notifications),
    [notifications, filter],
  );
  // Draw the first 15, then more as the student scrolls.
  const reveal = useReveal(shown.length, { step: 15, resetKey: filter });

  const groups = useMemo(() => {
    const map = new Map();
    shown.slice(0, reveal.limit).forEach((n) => {
      const label = groupLabel(n.created_at);
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(n);
    });
    return ["Today", "Yesterday", "Earlier"]
      .filter((label) => map.has(label))
      .map((label) => ({ label, items: map.get(label) }));
  }, [shown, reveal.limit]);

  return (
    <div className="notifpage">
      <AppHeader showSearch={false} />

      <main className="notifpage-main">
        <div className="notifpage-head">
          <div>
            <h1>Notifications</h1>
            <p className="notifpage-sub">
              Updates about your requests, chats, and agreements.
            </p>
          </div>
          {unreadNotifications > 0 && (
            <button
              type="button"
              className="notifpage-markall"
              onClick={markAllRead}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M4 12l5 5L20 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Mark all as read
            </button>
          )}
        </div>

        <div className="notifpage-tabs" role="tablist" aria-label="Filter">
          <button
            type="button"
            role="tab"
            aria-selected={filter === "all"}
            className={filter === "all" ? "is-on" : ""}
            onClick={() => setFilter("all")}
          >
            All
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === "unread"}
            className={filter === "unread" ? "is-on" : ""}
            onClick={() => setFilter("unread")}
          >
            Unread
            {unreadNotifications > 0 && (
              <span className="notifpage-count">
                {unreadNotifications > 99 ? "99+" : unreadNotifications}
              </span>
            )}
          </button>
        </div>

        {!notificationsLoaded ? (
          <SkeletonRows count={5} />
        ) : groups.length === 0 ? (
          <div className="notifpage-empty">
            <span className="notifpage-empty-icon">
              <BellIcon />
            </span>
            <h2>
              {filter === "unread"
                ? "No unread notifications"
                : "You are all caught up"}
            </h2>
            <p>
              {filter === "unread"
                ? "Everything has been read."
                : "New updates about your loans will show up here."}
            </p>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.label} className="notifpage-group">
              <h2>{group.label}</h2>
              <ul className="notifpage-list">
                {group.items.map((n) => {
                  const { Icon, tone } = iconFor(n.kind);
                  const unread = !n.read_at;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        className={`notifpage-row ${unread ? "is-unread" : ""}`}
                        onClick={() => openItem(n)}
                      >
                        <span
                          className={`notifpage-icon notifpage-icon--${tone}`}
                        >
                          <Icon />
                        </span>
                        <span className="notifpage-text">
                          <strong>{n.title}</strong>
                          {n.body && <span>{n.body}</span>}
                          <time dateTime={n.created_at}>
                            {timeAgo(n.created_at)}
                          </time>
                        </span>
                        {unread && (
                          <span className="notifpage-dot" aria-label="Unread" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
        {notificationsLoaded && <ShowMore reveal={reveal} noun="older notifications" />}
      </main>
    </div>
  );
}
