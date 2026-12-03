import { useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../lib/supabase";
import Avatar from "./Avatar";
import AvatarDrawer from "./AvatarDrawer";
import "./style/avatardrawer.css";

export default function AvatarEditor({ userId, name, currentUrl, onSaved }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [url, setUrl] = useState(currentUrl || "");

  const handleSave = async (blob) => {
    if (!userId) return;
    setSaving(true);
    setError("");

    const path = `${userId}/avatar.png`;
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(path, blob, {
        contentType: "image/png",
        upsert: true,
        cacheControl: "3600",
      });
    if (uploadError) {
      setSaving(false);
      return setError("The avatar could not be uploaded. Please try again.");
    }

    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    const publicUrl = `${data.publicUrl}?v=${Date.now()}`; // busts the cache after redrawing

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_url: publicUrl })
      .eq("id", userId);
    setSaving(false);
    if (updateError)
      return setError("The avatar could not be saved. Please try again.");

    setUrl(publicUrl);
    setOpen(false);
    if (onSaved) onSaved(publicUrl);
  };

  const handleRemove = async () => {
    setError("");
    await supabase.storage.from("avatars").remove([`${userId}/avatar.png`]);
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_url: null })
      .eq("id", userId);
    if (updateError) return setError("Could not remove the avatar.");
    setUrl("");
    if (onSaved) onSaved("");
  };

  return (
    <div className="avatar-editor">
      <Avatar url={url} name={name} size={88} />
      <div className="avatar-editor-text">
        <strong>Your avatar</strong>
        <p>
          Draw your own picture. Other students will see it next to your name.
        </p>
        <div className="avatar-editor-buttons">
          <button
            type="button"
            className="drawer-btn drawer-btn--primary"
            onClick={() => setOpen(true)}
          >
            {url ? "Redraw avatar" : "Draw avatar"}
          </button>
          {url && (
            <button type="button" className="drawer-btn" onClick={handleRemove}>
              Remove
            </button>
          )}
        </div>
        {error && (
          <p className="avatar-editor-error" role="alert">
            {error}
          </p>
        )}
      </div>

      {open &&
        createPortal(
          <div
            className="drawer-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Draw your avatar"
            onMouseDown={(e) =>
              e.target === e.currentTarget && !saving && setOpen(false)
            }
          >
            <div className="drawer-dialog">
              <h2>Draw your avatar</h2>
              <AvatarDrawer
                onSave={handleSave}
                onCancel={() => setOpen(false)}
                saving={saving}
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
