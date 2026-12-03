import { useState, useEffect } from "react";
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

  // Load the saved avatar whenever the component loads
  // or the logged-in user changes.
  useEffect(() => {
    let active = true;

    const loadAvatar = async () => {
      if (!userId) {
        setUrl("");
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("avatar_url")
        .eq("id", userId)
        .maybeSingle();

      if (!active) return;

      if (error) {
        console.error("Error loading avatar:", error);
        setError("Could not load your saved avatar.");
        return;
      }

      const savedUrl = data?.avatar_url || "";
      setUrl(savedUrl);
    };

    loadAvatar();

    return () => {
      active = false;
    };
  }, [userId]);

  // Upload and save avatar
  const handleSave = async (blob) => {
    if (!userId || saving) return;

    setSaving(true);
    setError("");

    try {
      // Confirm the authenticated user
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user || user.id !== userId) {
        throw new Error("Your session is invalid. Please sign in again.");
      }

      // Upload avatar to Storage
      const path = `${userId}/avatar.png`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, blob, {
          contentType: "image/png",
          upsert: true,
          cacheControl: "3600",
        });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);

      const publicUrl = `${data.publicUrl}?v=${Date.now()}`;

      // Save URL in profiles table
      const { data: updatedProfile, error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", userId)
        .select("avatar_url")
        .single();

      if (updateError) throw updateError;

      // Update local state
      setUrl(updatedProfile.avatar_url);
      setOpen(false);

      if (onSaved) onSaved(updatedProfile.avatar_url);
    } catch (err) {
      console.error("Avatar save error:", err);
      setError(err.message || "The avatar could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  // Remove avatar
  const handleRemove = async () => {
    if (!userId || saving) return;

    setSaving(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user || user.id !== userId) {
        throw new Error("Your session is invalid. Please sign in again.");
      }

      // Remove avatar from Storage
      const { error: removeError } = await supabase.storage
        .from("avatars")
        .remove([`${userId}/avatar.png`]);

      if (removeError) throw removeError;

      // Remove saved URL from database
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: null })
        .eq("id", userId);

      if (updateError) throw updateError;

      setUrl("");

      if (onSaved) onSaved("");
    } catch (err) {
      console.error("Avatar removal error:", err);
      setError(err.message || "Could not remove the avatar.");
    } finally {
      setSaving(false);
    }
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
            onClick={() => {
              setError("");
              setOpen(true);
            }}
            disabled={saving}
          >
            {url ? "Redraw avatar" : "Draw avatar"}
          </button>

          {url && (
            <button
              type="button"
              className="drawer-btn"
              onClick={handleRemove}
              disabled={saving}
            >
              {saving ? "Please wait..." : "Remove"}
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
                onCancel={() => !saving && setOpen(false)}
                saving={saving}
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
