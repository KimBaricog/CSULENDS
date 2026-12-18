import { useState } from "react";
import "./style/photo.css";

// An <img> that loads only when near the screen, decodes off the main thread,
// and fades in over a shimmer instead of popping in line by line.
// eager: for the first few photos at the top of a page.
export default function Photo({ src, alt = "", className = "", eager = false, ...rest }) {
  const [loadedSrc, setLoadedSrc] = useState(null);
  const loaded = loadedSrc === src;
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      className={`photo ${loaded ? "is-loaded" : ""} ${className}`}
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
