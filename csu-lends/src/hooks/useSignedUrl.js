import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

// Chat photos are private. This asks for a temporary link (valid 1 hour) and remembers it.
const cache = new Map();
const KEEP_MS = 50 * 60 * 1000;

export default function useSignedUrl(path, bucket = "chat-images") {
  const [url, setUrl] = useState(() => {
    const hit = path && cache.get(path);
    return hit && Date.now() - hit.at < KEEP_MS ? hit.url : "";
  });

  useEffect(() => {
    if (!path) {
      setUrl("");
      return undefined;
    }
    const hit = cache.get(path);
    if (hit && Date.now() - hit.at < KEEP_MS) {
      setUrl(hit.url);
      return undefined;
    }

    let active = true;
    supabase.storage
      .from(bucket)
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (!active || !data?.signedUrl) return;
        cache.set(path, { url: data.signedUrl, at: Date.now() });
        setUrl(data.signedUrl);
      });
    return () => {
      active = false;
    };
  }, [path, bucket]);

  return url;
}
