import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useProfile from "../hooks/useProfile";
import { useAppData } from "../context/AppData";
import VerifiedBadge from "./VerifiedBadge";
import {
  ProfileIcon,
  RequestsIcon,
  PlusIcon,
  SettingsIcon,
  ShieldIcon,
  LogoutIcon,
  BellIcon,
} from "./HeaderIcons";
import "./style/accountsheet.css";

// Account menu that slides up from the bottom on phones.
export default function AccountSheet({ open, onClose }) {
  const navigate = useNavigate();
  const { session } = useSession();
  const { profile } = useProfile();
  const { unreadNotifications } = useAppData();

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", handleKey);
    // The page behind the sheet stops scrolling while it is open.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const user = session?.user;
  const name =
    profile?.full_name || user?.user_metadata?.full_name || "Student";
  const initial = name.trim()[0]?.toUpperCase() || "?";

  const handleLogout = async () => {
    await supabase.auth.signOut();
    onClose();
    navigate("/");
  };

  return (
    <div
      className="account-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="account-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Account"
      >
        <span className="account-grabber" aria-hidden="true" />

        <div className="account-user">
          <span className="account-avatar" aria-hidden="true">
            {initial}
          </span>
          <div className="account-text">
            <div className="account-namerow">
              <strong>{name}</strong>
              {profile?.is_verified && <VerifiedBadge size="sm" />}
            </div>
            <span className="account-email">{user?.email}</span>
            {profile?.program && (
              <small className="account-program">{profile.program}</small>
            )}
          </div>
        </div>

        {profile && !profile.is_verified && (
          <Link
            to="/profile?tab=verify"
            className="account-verify"
            onClick={onClose}
          >
            <strong>Verify you are a CSU student</strong>
            <span>You need this to borrow or lend items.</span>
          </Link>
        )}

        <div className="account-list">
          <Link to="/profile" className="account-item" onClick={onClose}>
            <ProfileIcon />
            My profile
          </Link>

          <Link to="/lend" className="account-item" onClick={onClose}>
            <PlusIcon />
            Lend an item
          </Link>

          <Link to="/requests" className="account-item" onClick={onClose}>
            <RequestsIcon />
            My requests
          </Link>

          <Link to="/settings" className="account-item" onClick={onClose}>
            <SettingsIcon />
            Settings &amp; policies
          </Link>

          {profile?.is_admin && (
            <Link to="/admin" className="account-item" onClick={onClose}>
              <ShieldIcon />
              Admin review
            </Link>
          )}
        </div>

        <button
          type="button"
          className="account-item account-item--danger"
          onClick={handleLogout}
        >
          <LogoutIcon />
          Log out
        </button>

        <button type="button" className="account-close" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
