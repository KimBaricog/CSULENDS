import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useProfile from "../hooks/useProfile";
import VerifiedBadge from "./VerifiedBadge";
import NotificationBell from "./NotificationBell";
import { useAppData } from "../context/AppData";
import Avatar from "./Avatar";
import {
  RequestsIcon,
  ChatIcon,
  ShieldIcon,
  PlusIcon,
  ProfileIcon,
  SettingsIcon,
  LogoutIcon,
  LoginIcon,
} from "./HeaderIcons";
import "./style/appheader.css";

const csulendsLogo = "/csu-icon.svg";

const navClass = ({ isActive }) =>
  `app-header-link ${isActive ? "is-active" : ""}`;

// Top bar. Logged-in students see the full menu; visitors see the search and Log in / Create account.
// Props: searchValue and onSearchChange (the Browse page owns the search text).
export default function AppHeader({
  searchValue = "",
  onSearchChange,
  showSearch = true,
}) {
  const navigate = useNavigate();
  const { session, loading: sessionLoading } = useSession();
  const { profile } = useProfile();
  const { unreadChats } = useAppData();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const user = session?.user;
  const fullName = user?.user_metadata?.full_name || profile?.full_name || "";
  const name = fullName || user?.email || "";
  const initial = name ? name.trim()[0].toUpperCase() : "?";

  // Close the menu when clicking outside it or pressing Escape.
  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target))
        setMenuOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const handleLogout = async () => {
    setMenuOpen(false);
    await supabase.auth.signOut();
    navigate("/");
  };

  const closeMenu = () => setMenuOpen(false);
  const isGuest = !sessionLoading && !session;

  return (
    <header className={`app-header ${isGuest ? "app-header--guest" : ""}`}>
      {/* /browse needs a login, so visitors go to the public home page instead. */}
      <Link to={session ? "/browse" : "/"} className="app-header-brand">
        <span className="app-header-dot">
          <img src={csulendsLogo} alt="" />
        </span>
        <span className="app-header-brandname">CSULends</span>
      </Link>

      {showSearch ? (
        <div className="app-header-search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <g
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </g>
          </svg>
          <input
            type="search"
            placeholder="Search rackets, calculators, books..."
            aria-label="Search items"
            value={searchValue}
            onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
          />
        </div>
      ) : (
        <div className="app-header-spacer" />
      )}

      <nav className="app-header-right" aria-label="Main">
        {/* While the session is being checked, show nothing to avoid a flicker. */}
        {sessionLoading ? null : !session ? (
          <>
            <Link to="/login" className="header-link header-link--strong">
              <LoginIcon />
              <span>Log in</span>
            </Link>
            <Link to="/signup" className="header-btn-primary">
              Create account
            </Link>
          </>
        ) : (
          <>
            <div className="app-header-links">
              {profile?.is_admin && (
                <NavLink to="/admin" className={navClass} title="Admin">
                  <ShieldIcon />
                  <span className="app-header-label">Admin</span>
                </NavLink>
              )}
              <NavLink to="/requests" className={navClass} title="Requests">
                <RequestsIcon />
                <span className="app-header-label">Requests</span>
              </NavLink>
              <NavLink
                to="/chats"
                className={navClass}
                title="Chats"
                aria-label={unreadChats > 0 ? "Chats, new messages" : "Chats"}
              >
                <span className="app-header-iconwrap">
                  <ChatIcon />
                  {unreadChats > 0 && (
                    <span className="app-header-unread" aria-hidden="true" />
                  )}
                </span>
                <span className="app-header-label">Chats</span>
              </NavLink>
            </div>

            <span className="app-header-divider" aria-hidden="true" />

            <NotificationBell />

            <Link to="/lend" className="app-header-lend">
              <PlusIcon />
              <span>Lend an item</span>
            </Link>

            <div className="app-header-menu" ref={menuRef}>
              <button
                type="button"
                className="app-header-avatar"
                onClick={() => setMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Account menu"
              >
                <Avatar url={profile?.avatar_url} name={name} size={40} />
              </button>

              {menuOpen && (
                <div className="app-header-dropdown" role="menu">
                  <div className="app-header-user">
                    <Avatar
                      url={profile?.avatar_url}
                      name={name}
                      size={44}
                      className="app-header-user-avatar"
                    />
                    <div className="app-header-user-text">
                      <strong>
                        {fullName || "Student"}
                        {profile?.is_verified && <VerifiedBadge size="sm" />}
                      </strong>
                      <span>{user?.email}</span>
                    </div>
                  </div>

                  {profile && !profile.is_verified && (
                    <Link
                      to="/profile?tab=verify"
                      className="app-header-verify"
                      role="menuitem"
                      onClick={closeMenu}
                    >
                      Verify you are a CSU student
                    </Link>
                  )}

                  <Link
                    to="/profile"
                    className="app-header-item"
                    role="menuitem"
                    onClick={closeMenu}
                  >
                    <ProfileIcon />
                    My profile
                  </Link>
                  <Link
                    to="/requests"
                    className="app-header-item"
                    role="menuitem"
                    onClick={closeMenu}
                  >
                    <RequestsIcon />
                    My requests
                  </Link>
                  <Link
                    to="/settings"
                    className="app-header-item"
                    role="menuitem"
                    onClick={closeMenu}
                  >
                    <SettingsIcon />
                    Settings &amp; policies
                  </Link>
                  {profile?.is_admin && (
                    <Link
                      to="/admin"
                      className="app-header-item"
                      role="menuitem"
                      onClick={closeMenu}
                    >
                      <ShieldIcon />
                      Admin review
                    </Link>
                  )}

                  <div className="app-header-sep" role="separator" />

                  <button
                    type="button"
                    className="app-header-item app-header-item--danger"
                    role="menuitem"
                    onClick={handleLogout}
                  >
                    <LogoutIcon />
                    Log out
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </nav>
    </header>
  );
}
