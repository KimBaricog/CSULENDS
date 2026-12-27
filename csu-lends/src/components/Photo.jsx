import { useState } from "react";
import { splitPhotoUrl } from "../lib/photoBlur";
import "./style/photo.css";

// An <img> that loads only when near the screen, decodes off the main thread,
// and shows a blurry preview until it is ready instead of popping in line by line.
// Photos without a preview in their link (see lib/photoBlur.js) get a shimmer.
// eager: for the first few photos at the top of a page.
export default function Photo({ src: url, alt = "", className = "", eager = false, ...rest }) {
  const { src, blur } = splitPhotoUrl(url);
  const [loadedSrc, setLoadedSrc] = useState(null);
  const loaded = loadedSrc === src;
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      className={`photo ${blur ? "has-blur" : ""} ${loaded ? "is-loaded" : ""} ${className}`}
      style={blur && !loaded ? { background: `url("${blur}") center / cover no-repeat` } : undefined}
      ref={(node) => {
        // Already in the browser cache: show it right away.
        if (node?.complete && node.naturalWidth > 0 && !loaded) setLoadedSrc(src);
      }}
      onLoad={() => setLoadedSrc(src)}
      onError={() => setLoadedSrc(src)}
      {...rest}
    />
  );
}
