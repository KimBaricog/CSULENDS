// Each item photo link carries its own tiny blurry preview after a "#":
//   https://…/item-photos/abc.jpg#blur=webp,UklGR…
// Browsers never send the part after "#" to the server, so the link still works as normal,
// and the preview arrives together with the item instead of needing its own download.
import { makeThumbnail } from "./compressImage";

const TAG = "#blur=";
// Links come from other students' rows, so only a plain, small picture is accepted.
const VALID = /^(webp|png|jpeg),([A-Za-z0-9+/]+={0,2})$/;
const MAX_LENGTH = 6000;

// "link#blur=…" -> { src: "link", blur: "data:image/…" or null }
export function splitPhotoUrl(url) {
  const at = url ? url.indexOf(TAG) : -1;
  if (at === -1) return { src: url, blur: null };
  const value = url.slice(at + TAG.length);
  const match = value.length <= MAX_LENGTH ? VALID.exec(value) : null;
  return {
    src: url.slice(0, at),
    blur: match ? `data:image/${match[1]};base64,${match[2]}` : null,
  };
}

// True when the database refused a link because of its length or format
// (23514 = check rule, 22001 = too long). The same link without a preview may still fit.
export const linkRefused = (error) => error?.code === "23514" || error?.code === "22001";

// Adds the blurry preview of `file` to its link. A preview is a nice extra:
// if it can't be made, the plain link is returned.
export async function withBlur(url, file) {
  const { src } = splitPhotoUrl(url);
  try {
    const blob = await makeThumbnail(file);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const value = `${blob.type.replace("image/", "")},${btoa(String.fromCharCode(...bytes))}`;
    return value.length <= MAX_LENGTH && VALID.test(value) ? `${src}${TAG}${value}` : src;
  } catch {
    return src;
  }
}
