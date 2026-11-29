import { useNavigate } from "react-router-dom";
import AppHeader from "../components/AppHeader";
import NotificationList from "../components/NotificationList";
import { useAppData } from "../context/AppData";
import "../components/style/notifications.css";
import "./style/notificationspage.css";

export default function Notifications() {
  const navigate = useNavigate();
  const { notifications, unreadNotifications, markRead, markAllRead } = useAppData();

  const openItem = (item) => {
    markRead(item.id);
    navigate(item.link || "/requests");
  };

  return (
    <div className="notifpage">
      <AppHeader showSearch={false} />

      <main className="notifpage-main">
        <div className="notifpage-head">
          <h1>Notifications</h1>
          {unreadNotifications > 0 && (
            <button type="button" onClick={markAllRead}>Mark all as read</button>
          )}
        </div>
        <p className="notifpage-sub">Updates about your requests, chats, and agreements.</p>

        <div className="notifpage-card">
          <NotificationList items={notifications} onOpen={openItem} emptyText="You are all caught up." />
        </div>
      </main>
    </div>
  );
}
