import { useState } from "react";
import { NavLink } from "react-router-dom";
import AccountSheet from "./AccountSheet";
import { useAppData } from "../context/AppData";
import "./style/bottomnav.css";

const ICONS = {
  browse: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 11l8-7 8 7v9H4z" />
      </g>
    </svg>
  ),
  requests: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M5 7h14M5 12h14M5 17h9" />
      </g>
    </svg>
  ),
  profile: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1-5 15-5 16 0" />
      </g>
    </svg>
  ),
  plus: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 5v14M5 12h14"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  ),
  messages: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
      </g>
    </svg>
  ),
};

const itemClass = ({ isActive }) =>
  `bottomnav-item ${isActive ? "is-active" : ""}`;

// Bottom navigation bar. It only appears on phones and small tablets (see bottomnav.css).
export default function BottomNav() {
  const [accountOpen, setAccountOpen] = useState(false);
  const { unreadChats, unreadNotifications } = useAppData();

  return (
    <>
      <nav className="bottomnav" aria-label="Main">
        <NavLink to="/browse" className={itemClass}>
          {ICONS.browse}
          Browse
        </NavLink>

        {/* Requests has no unread count of its own, so no badge here. */}
        <NavLink to="/requests" className={itemClass}>
          <span className="bottomnav-iconwrap">{ICONS.requests}</span>
          Requests
        </NavLink>

        <NavLink
          to="/lend"
          aria-label="Lend an item"
          className={({ isActive }) =>
            `bottomnav-plus ${isActive ? "is-active" : ""}`
          }
        >
          {ICONS.plus}
        </NavLink>

        <NavLink
          to="/chats"
          className={itemClass}
          aria-label={unreadChats > 0 ? "Chats, new messages" : "Chats"}
        >
          <span className="bottomnav-iconwrap">
            {ICONS.messages}
            {unreadChats > 0 && (
              <span className="bottomnav-dot" aria-hidden="true" />
            )}
          </span>
          Chats
        </NavLink>

        <button
          type="button"
          className={`bottomnav-item ${accountOpen ? "is-active" : ""}`}
          onClick={() => setAccountOpen(true)}
          aria-haspopup="dialog"
        >
          <span className="bottomnav-iconwrap">
            {ICONS.profile}
            {unreadNotifications > 0 && (
              <span className="bottomnav-dot" aria-label="New notifications" />
            )}
          </span>
          Profile
        </button>
      </nav>

      <AccountSheet open={accountOpen} onClose={() => setAccountOpen(false)} />
    </>
  );
}
