import { useEffect, useState } from "react";
import useSignedUrl from "../hooks/useSignedUrl";
import Icon from "./Icon";

// A photo from a chat. Tap it to see it bigger.
export default function ChatImage({ path }) {
  const url = useSignedUrl(path);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  if (!url) return <span className="chatimg-loading">Loading photo...</span>;

  return (
    <>
      <button type="button" className="chatimg" onClick={() => setOpen(true)} aria-label="Open photo">
        <img src={url} alt="Photo sent in the chat" loading="lazy" />
      </button>

      {open && (
        <div className="chatimg-overlay" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <img src={url} alt="Photo sent in the chat, large" />
          <button type="button" className="chatimg-close" onClick={() => setOpen(false)} aria-label="Close photo"><Icon name="close" /></button>
        </div>
      )}
    </>
  );
}
