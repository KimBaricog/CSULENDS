import { supabase } from "./supabase";
import { compressImage } from "./compressImage";
import { linkRefused, splitPhotoUrl, withBlur } from "./photoBlur";

const BUCKET = "item-photos";
const BIG = 400 * 1024; // photos above this are shrunk
const MARKER = `/object/public/${BUCKET}/`;

const pathOf = (url) => {
  const at = (url || "").indexOf(MARKER);
  return at === -1 ? null : decodeURIComponent(url.slice(at + MARKER.length).split(/[?#]/)[0]);
};

async function sizeOf(url) {
  try {
    const res = await fetch(url, { method: "HEAD", cache: "no-store" });
    return Number(res.headers.get("content-length")) || 0;
  } catch {
    return 0;
  }
}

// Saves through an admin-only database function (supabase/sql/admin_item_photo.sql).
// Returns null, or the error.
async function saveUrl(id, photoUrl) {
  const { error } = await supabase.rpc("admin_set_item_photo", {
    p_item: String(id),
    p_url: photoUrl,
  });
  if (error?.code === "PGRST202") {
    return new Error("Run supabase/sql/admin_item_photo.sql in the Supabase SQL Editor first.");
  }
  return error;
}

// Admin tool: finds item photos that are too big, shrinks them in this browser,
// uploads the small copy (cached for a year), points the item at it and removes the old file.
// Photos that have no blurry preview yet get one too.
// onProgress({ done, total, saved, current }) is called as it goes. Returns the same summary.
export async function optimizeItemPhotos(adminId, onProgress = () => {}) {
  const { data: items, error } = await supabase
    .from("items")
    .select("id, name, photo_url")
    .not("photo_url", "is", null);
  if (error) throw error;

  const result = { done: 0, total: items.length, shrunk: 0, blurred: 0, saved: 0, failed: 0, current: "", reason: "" };
  for (const item of items) {
    result.current = item.name;
    onProgress({ ...result });
    try {
      const before = await sizeOf(item.photo_url);
      const needsBlur = !splitPhotoUrl(item.photo_url).blur;
      if (before > BIG || needsBlur) {
        const res = await fetch(item.photo_url, { cache: "no-store" });
        if (!res.ok) throw new Error(`Photo download failed (${res.status})`);
        const blob = await res.blob();
        const original = new File([blob], "photo.jpg", { type: blob.type || "image/jpeg" });
        const small = before > BIG ? await compressImage(original) : original;

        if (small !== original && small.size < original.size) {
          const path = `${adminId}/optimized/${item.id}-${Date.now()}.jpg`;
          const { error: upErr } = await supabase.storage
            .from(BUCKET)
            .upload(path, small, { contentType: "image/jpeg", cacheControl: "31536000" });
          if (upErr) throw upErr;

          const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
          const photoUrl = await withBlur(pub.publicUrl, small);
          let updErr = await saveUrl(item.id, photoUrl);
          // Shrinking matters most: if only the preview is refused, save without it.
          const blurRefused = linkRefused(updErr) && photoUrl !== pub.publicUrl;
          if (blurRefused) {
            result.reason = updErr.message;
            updErr = await saveUrl(item.id, pub.publicUrl);
          }
          if (updErr) {
            await supabase.storage.from(BUCKET).remove([path]);
            throw updErr;
          }

          const oldPath = pathOf(item.photo_url);
          if (oldPath) await supabase.storage.from(BUCKET).remove([oldPath]);
          result.shrunk += 1;
          if (!blurRefused && splitPhotoUrl(photoUrl).blur) result.blurred += 1;
          result.saved += original.size - small.size;
        } else if (needsBlur) {
          const photoUrl = await withBlur(item.photo_url, original);
          if (!splitPhotoUrl(photoUrl).blur) throw new Error("Could not make the blurry preview");
          const updErr = await saveUrl(item.id, photoUrl);
          if (updErr) throw updErr;
          result.blurred += 1;
        }
      }
    } catch (e) {
      console.error(`Could not optimize photo of item ${item.id}:`, e);
      result.failed += 1;
      result.reason ||= e?.message || String(e);
    }
    result.done += 1;
    onProgress({ ...result });
  }
  result.current = "";
  return result;
}
