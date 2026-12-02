import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useProfile from "../hooks/useProfile";
import VerifiedBadge from "./VerifiedBadge";
import "./style/appheader.css";
import NotificationBell from "./NotificationBell";
import MessageIcon from "./MessageIcon";
import { useAppData } from "../context/AppData";
const csulendsLogo = "/csu-icon.svg";

// Top bar. Logged-in students see the full menu; visitors see the search and a Log in button.
// Props: searchValue and onSearchChange (the Browse page owns the search text).
export default function AppHeader({
  searchValue = "",
  onSearchChange,
  showSearch = true,
}) {
  const navigate = useNavigate();
  const { session, loading: sessionLoading } = useSession();
  const { profile } = useProfile();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const { unreadChats, unreadNotifications } = useAppData();

  const user = session?.user;
  const name =
    user?.user_metadata?.full_name || user?.email || user?.is_verified || "";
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
    await supabase.auth.signOut();
    navigate("/");
  };

  const isGuest = !sessionLoading && !session;
  return (
    <header className={`app-header ${isGuest ? "app-header--guest" : ""}`}>
      {/* /browse needs a login, so visitors go to the public home page instead. */}
      <Link to={session ? "/browse" : "/"} className="app-header-brand">
        <span className="app-header-dot">
          <img src={csulendsLogo} alt="" />
        </span>
        CSULends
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
              Log in
            </Link>

            <Link to="/signup" className="header-btn-primary">
              Create account
            </Link>
          </>
        ) : (
          <>
            {profile?.is_admin && (
              <Link to="/admin" className="app-header-link">
                Admin
              </Link>
            )}
            <Link to="/requests" className="app-header-link">
              Requests
            </Link>
            <NavLink to="/chats" className="message">
              <MessageIcon />
              {unreadChats > 0 && (
                <span className="bottomnav-dot" aria-hidden="true" />
              )}
            </NavLink>

            <NotificationBell />
            <Link to="/lend" className="app-header-lend">
              + Lend an item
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
                {initial}
              </button>

              {menuOpen && (
                <div className="app-header-dropdown" role="menu">
                  <div className="app-header-user">
                    <strong>
                      {user?.user_metadata?.full_name || "Student"}
                    </strong>
                    <span>
                      {profile?.is_verified && <VerifiedBadge size="sm" />}
                    </span>
                    <span>{user?.email}</span>
                  </div>
                  <Link
                    to="/profile"
                    className="app-header-item"
                    role="menuitem"
                  >
                    My profile
                  </Link>
                  <Link
                    to="/requests"
                    className="app-header-item"
                    role="menuitem"
                  >
                    My requests
                  </Link>
                  {profile?.is_admin && (
                    <Link
                      to="/admin"
                      className="app-header-item"
                      role="menuitem"
                    >
                      Admin review
                    </Link>
                  )}
                  <button
                    type="button"
                    className="app-header-item"
                    role="menuitem"
                    onClick={handleLogout}
                  >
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
