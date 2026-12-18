import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";

// Notifications and unread chats, shared by the header bell, the bottom bar, and the Requests page.
const EMPTY = {
  notifications: [],
  notificationsLoaded: true,
  unreadNotifications: 0,
  chats: {},
  unreadChats: 0,
  markRead: async () => {},
  markAllRead: async () => {},
  refreshNotifications: () => {},
  refreshChats: () => {},
};

const AppDataContext = createContext(EMPTY);
export const useAppData = () => useContext(AppDataContext);

const NOTE_COLUMNS = "id, kind, title, body, link, request_id, read_at, created_at";

export function AppDataProvider({ children }) {
  const { session } = useSession();
  const userId = session?.user?.id;
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const [chats, setChats] = useState({});

  const refreshNotifications = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from("notifications")
      .select(NOTE_COLUMNS)
      .eq("user_id", userId)
      .neq("kind", "message") // chat messages show on the Chats badge instead
      .order("created_at", { ascending: false })
      .limit(40);
    if (!error) setNotifications(data || []);
    setNotificationsLoaded(true);
  }, [userId]);

  // Chats I am in that are still open, keyed by request id.
  const refreshChats = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.rpc("my_chats");
    if (error) return;
    const map = {};
    (data || []).forEach((chat) => {
      map[chat.request_id] = chat;
    });
    setChats(map);
  }, [userId]);

  useEffect(() => {
    if (!userId) return undefined;
    refreshNotifications();
    refreshChats();

    const refreshAll = () => {
      if (document.visibilityState === "visible") {
        refreshNotifications();
        refreshChats();
      }
    };
    // Live updates when Realtime is on, plus a slow refresh as a safety net.
    const timer = setInterval(refreshAll, 30000);
    document.addEventListener("visibilitychange", refreshAll);

    let debounce;
    const channel = supabase
      .channel(`appdata-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        () => refreshNotifications()
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        clearTimeout(debounce);
        debounce = setTimeout(refreshChats, 400);
      })
      .subscribe();

    return () => {
      clearInterval(timer);
      clearTimeout(debounce);
      document.removeEventListener("visibilitychange", refreshAll);
      supabase.removeChannel(channel);
    };
  }, [userId, refreshNotifications, refreshChats]);

  const markRead = useCallback(
    async (id) => {
      const now = new Date().toISOString();
      setNotifications((current) => current.map((n) => (n.id === id && !n.read_at ? { ...n, read_at: now } : n)));
      await supabase.from("notifications").update({ read_at: now }).eq("id", id);
    },
    []
  );

  const markAllRead = useCallback(async () => {
    if (!userId) return;
    const now = new Date().toISOString();
    setNotifications((current) => current.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    await supabase.from("notifications").update({ read_at: now }).eq("user_id", userId).is("read_at", null);
  }, [userId]);

  const value = useMemo(
    () => ({
      notifications,
      notificationsLoaded,
      unreadNotifications: notifications.filter((n) => !n.read_at).length,
      chats,
      unreadChats: Object.values(chats).reduce((total, chat) => total + (chat.unread || 0), 0),
      markRead,
      markAllRead,
      refreshNotifications,
      refreshChats,
    }),
    [notifications, notificationsLoaded, chats, markRead, markAllRead, refreshNotifications, refreshChats]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}
