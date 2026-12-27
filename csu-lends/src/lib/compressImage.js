// Shrinks a photo before upload. Returns a smaller JPEG File, or the original if it can't do better.
// Aims for at most `target` bytes: if the first try is still too big, it tries smaller and softer.
export async function compressImage(
  file,
  { maxSize = 1000, quality = 0.8, target = 350 * 1024 } = {},
) {
  const source = await decode(file);
  try {
    const attempts = [
      [maxSize, quality],
      [Math.round(maxSize * 0.8), quality - 0.1],
      [Math.round(maxSize * 0.65), quality - 0.2],
    ];
    let best = null;
    for (const [size, q] of attempts) {
      const blob = await draw(source, size, q);
      if (blob && (!best || blob.size < best.size)) best = blob;
      if (best && best.size <= target) break;
    }
    if (!best || best.size >= file.size) return file;

    const name = (file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg";
    return new File([best], name, { type: "image/jpeg" });
  } finally {
    source.close?.();
  }
}

// A 16px copy of the photo, used as its blurry preview (see photoBlur.js).
// Safari can't write WebP and gives a PNG instead, which is fine at this size.
export async function makeThumbnail(file) {
  const source = await decode(file);
  try {
    return await draw(source, 16, 0.6, "image/webp");
  } finally {
    source.close?.();
  }
}

// Reads the photo. createImageBitmap respects the phone's rotation; some browsers
// can't use it on every file, so an <img> is the fallback.
async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

async function draw(source, maxSize, quality, type = "image/jpeg") {
  const w0 = source.naturalWidth || source.width;
  const h0 = source.naturalHeight || source.height;
  const scale = Math.min(1, maxSize / Math.max(w0, h0));
  const width = Math.max(1, Math.round(w0 * scale));
  const height = Math.max(1, Math.round(h0 * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff"; // transparent PNGs would turn black as JPEG otherwise
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);

  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}
