import { timeAgo } from "../lib/timeAgo";

// A list of notifications. onOpen(notification) is called when one is tapped.
export default function NotificationList({ items, onOpen, emptyText = "No notifications yet." }) {
  if (items.length === 0) return <p className="notif-empty">{emptyText}</p>;

  return (
    <ul className="notif-list">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            className={`notif-item ${item.read_at ? "" : "is-unread"}`}
            onClick={() => onOpen(item)}
          >
            <span className="notif-dot" aria-label={item.read_at ? "Read" : "New"} />
            <span className="notif-text">
              <strong>{item.title}</strong>
              {item.body && <span>{item.body}</span>}
              <small>{timeAgo(item.created_at)}</small>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
