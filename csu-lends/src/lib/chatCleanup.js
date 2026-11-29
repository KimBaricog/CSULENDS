import { supabase } from "./supabase";

const BUCKET = "chat-images";

// Deletes the photo FILES of chats that were already deleted. The database keeps a list
// (chat_media_queue). Each student removes their own photos; an admin can remove everyone's.
export async function sweepChatMedia(userId, { all = false } = {}) {
  try {
    let query = supabase.from("chat_media_queue").select("id, path").limit(100);
    if (!all) query = query.eq("owner_id", userId);
    const { data } = await query;
    if (!data || data.length === 0) return 0;

    const { error } = await supabase.storage.from(BUCKET).remove(data.map((row) => row.path));
    if (error) return 0;
    await supabase.from("chat_media_queue").delete().in("id", data.map((row) => row.id));
    return data.length;
  } catch {
    return 0;
  }
}

// Runs at most once an hour per browser: deletes expired chats, then this student's old photos.
export async function runChatCleanup(userId) {
  try {
    const key = "csulends-cleanup-at";
    const last = Number(localStorage.getItem(key) || 0);
    if (Date.now() - last < 3600000) return;
    localStorage.setItem(key, String(Date.now()));
  } catch {
    // Storage can be blocked. Carry on without the throttle.
  }
  await supabase.rpc("cleanup_expired_chats").then(
    () => {},
    () => {}
  );
  await sweepChatMedia(userId);
}
