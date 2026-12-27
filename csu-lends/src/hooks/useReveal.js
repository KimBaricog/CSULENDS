import { useCallback, useEffect, useRef, useState } from "react";

// Shows a long list a batch at a time instead of drawing everything at once.
// The next batch appears when the student scrolls near the end (or taps "Show more").
//   const reveal = useReveal(list.length, { step: 10, resetKey: tab });
//   list.slice(0, reveal.limit).map(...)   then   <ShowMore reveal={reveal} />
// ahead: how many pixels before the end of the list the next batch loads.
// resetKey: when it changes (new tab, filter or search), start again from the first batch.
export default function useReveal(total, { step = 12, resetKey, ahead = 300 } = {}) {
  const [limit, setLimit] = useState(step);
  const [prevKey, setPrevKey] = useState(resetKey);
  if (resetKey !== prevKey) {
    setPrevKey(resetKey);
    setLimit(step);
  }

  const showMore = useCallback(() => setLimit((n) => n + step), [step]);

  // Watches the marker under the list. ShowMore re-mounts it after every batch,
  // so if the marker is still on screen (a tall screen), the next batch follows.
  const observerRef = useRef(null);
  const observeEnd = useCallback(
    (node) => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      if (!node || typeof IntersectionObserver === "undefined") return;
      const observer = new IntersectionObserver(
        ([entry]) => entry.isIntersecting && showMore(),
        { rootMargin: `${ahead}px 0px` },
      );
      observer.observe(node);
      observerRef.current = observer;
    },
    [showMore, ahead],
  );
  useEffect(() => () => observerRef.current?.disconnect(), []);

  return {
    limit,
    hasMore: total > limit,
    remaining: Math.max(0, total - limit),
    showMore,
    observeEnd,
  };
}
