import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useCachedState from "../hooks/useCachedState";
import usePickups from "../hooks/usePickups";

// Notifications and unread chats, shared by the header bell, the bottom bar, and the Requests page.
const EMPTY = {
  notifications: [],
  notificationsLoaded: true,
  chatsLoaded: true,
  unreadNotifications: 0,
  chats: {},
  unreadChats: 0,
  pickups: [],
  refreshPickups: () => {},
  markRead: async () => {},
  markAllRead: async () => {},
  refreshNotifications: () => {},
  refreshChats: () => {},
};

const NONE = [];
const NO_CHATS = {};

const AppDataContext = createContext(EMPTY);
export const useAppData = () => useContext(AppDataContext);

const NOTE_COLUMNS = "id, kind, title, body, link, request_id, read_at, created_at";

export function AppDataProvider({ children }) {
  const { session } = useSession();
  const userId = session?.user?.id;
  const [notifications, setNotifications, notificationsCached] = useCachedState(`notifications:${userId}`, NONE);
  const [notificationsFetched, setNotificationsFetched] = useState(false);
  const notificationsLoaded = notificationsFetched || notificationsCached;
  const [chats, setChats, chatsCached] = useCachedState(`open-chats:${userId}`, NO_CHATS);
  const [chatsFetched, setChatsFetched] = useState(false);
  const chatsLoaded = chatsFetched || chatsCached;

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
    setNotificationsFetched(true);
  }, [userId, setNotifications]);

  const { pickups, refreshPickups } = usePickups(userId, notifications[0]?.id, refreshNotifications);

  // Chats I am in that are still open, keyed by request id. Chats I deleted are left out.
  // other_deleted: the other student deleted it. can_delete: deleting is set up in the
  // database (supabase/sql/delete_chat.sql).
  const refreshChats = useCallback(async () => {
    if (!userId) return;
    const [{ data, error }, deletions] = await Promise.all([
      supabase.rpc("my_chats"),
      supabase.rpc("my_chat_deletions"),
    ]);
    setChatsFetched(true);
    const notSetUp = deletions.error?.code === "PGRST202";
    // On a connection problem keep the current list, so deleted chats don't reappear.
    if (error || (deletions.error && !notSetUp)) return;
    const mine = new Set();
    const theirs = new Set();
    (deletions.data || []).forEach((row) =>
      (row.by_me ? mine : theirs).add(String(row.conversation_id)),
    );
    const map = {};
    (data || []).forEach((chat) => {
      const id = String(chat.conversation_id);
      if (mine.has(id)) return;
      map[chat.request_id] = { ...chat, other_deleted: theirs.has(id), can_delete: !notSetUp };
    });
    setChats(map);
  }, [userId, setChats]);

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
        (payload) => {
          refreshNotifications();
          if (payload.new?.kind === "chat_deleted") refreshChats();
        }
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
    [setNotifications]
  );

  const markAllRead = useCallback(async () => {
    if (!userId) return;
    const now = new Date().toISOString();
    setNotifications((current) => current.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    await supabase.from("notifications").update({ read_at: now }).eq("user_id", userId).is("read_at", null);
  }, [userId, setNotifications]);

  const value = useMemo(
    () => ({
      notifications,
      notificationsLoaded,
      unreadNotifications: notifications.filter((n) => !n.read_at).length,
      chats,
      chatsLoaded,
      unreadChats: Object.values(chats).reduce((total, chat) => total + (chat.unread || 0), 0),
      pickups,
      refreshPickups,
      markRead,
      markAllRead,
      refreshNotifications,
      refreshChats,
    }),
    [notifications, notificationsLoaded, chats, chatsLoaded, pickups, refreshPickups, markRead, markAllRead, refreshNotifications, refreshChats]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}
