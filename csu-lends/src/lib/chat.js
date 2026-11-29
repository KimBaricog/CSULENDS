// Settings and helpers for chat. The database enforces the same limits (see csulends_messaging.sql).

export const MAX_MESSAGE = 500;
export const MAX_CHAT_IMAGE_MB = 5;
export const CHAT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIDE = 1600;

export const REPORT_REASONS = [
  { value: "harassment", label: "Harassment or bullying" },
  { value: "scam", label: "Scam or fake item" },
  { value: "inappropriate_image", label: "Inappropriate photo" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Something else" },
];

export const REASON_LABELS = Object.fromEntries(REPORT_REASONS.map((r) => [r.value, r.label]));

// 83,000,000 ms -> "23h 4m". Used for the "chat will be deleted in..." countdown.
export function formatCountdown(ms) {
  if (ms === null || ms === undefined || ms <= 0) return "0m";
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export const formatDay = (value) =>
  new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

// Checks a photo and shrinks it. Redrawing it also removes hidden data such as the GPS location.
// Videos are refused here (and again by the database and the storage bucket).
export async function prepareChatImage(file) {
  if (file.type.startsWith("video/")) {
    throw new Error("Videos are not allowed. Send a photo instead.");
  }
  if (!CHAT_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Use a JPG, PNG, or WebP photo.");
  }

  let blob = file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const output = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (output) blob = output;
  } catch {
    // If the browser cannot redraw it, send the original (it still has to pass the size check).
  }

  if (blob.size > MAX_CHAT_IMAGE_MB * 1024 * 1024) {
    throw new Error(`The photo must be under ${MAX_CHAT_IMAGE_MB} MB.`);
  }
  const type = blob === file ? file.type : "image/jpeg";
  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  return { blob, type, ext };
}
