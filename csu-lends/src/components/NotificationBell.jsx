import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAppData } from "../context/AppData";
import NotificationList from "./NotificationList";
import "./style/notifications.css";

// Bell for the top bar. Shows the number of unread notifications and a small list.
export default function NotificationBell() {
  const navigate = useNavigate();
  const { notifications, unreadNotifications, markRead, markAllRead } = useAppData();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const handleKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const openItem = (item) => {
    markRead(item.id);
    setOpen(false);
    navigate(item.link || "/requests");
  };

  return (
    <div className="bell" ref={ref}>
      <button
        type="button"
        className="bell-btn"
        aria-label={unreadNotifications > 0 ? `Notifications, ${unreadNotifications} new` : "Notifications"}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7" />
            <path d="M10 20a2 2 0 0 0 4 0" />
          </g>
        </svg>
        {unreadNotifications > 0 && (
          <span className="bell-count">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>
        )}
      </button>

      {open && (
        <div className="bell-panel" role="dialog" aria-label="Notifications">
          <div className="bell-head">
            <strong>Notifications</strong>
            {unreadNotifications > 0 && (
              <button type="button" onClick={markAllRead}>Mark all as read</button>
            )}
          </div>
          <NotificationList items={notifications.slice(0, 8)} onOpen={openItem} />
          <Link to="/notifications" className="bell-all" onClick={() => setOpen(false)}>See all</Link>
        </div>
      )}
    </div>
  );
}
