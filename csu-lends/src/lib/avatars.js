import { supabase } from "./supabase";

// Some student data (like the student_summaries function) has no avatar_url.
// This looks the pictures up in profiles and fills them in, keyed by the row's id.
// If the lookup fails, the rows come back unchanged and the initials show instead.
export async function addAvatars(rows, idKey = "id") {
  const list = rows || [];
  const missing = [
    ...new Set(list.filter((row) => row && !row.avatar_url).map((row) => row[idKey]).filter(Boolean)),
  ];
  if (missing.length === 0) return list;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, avatar_url")
    .in("id", missing);
  if (error || !data) return list;

  const urls = Object.fromEntries(data.map((p) => [p.id, p.avatar_url]));
  return list.map((row) =>
    row && !row.avatar_url && urls[row[idKey]]
      ? { ...row, avatar_url: urls[row[idKey]] }
      : row,
  );
}
