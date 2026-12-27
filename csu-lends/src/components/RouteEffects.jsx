import { useEffect, useState } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { rememberPage } from "../lib/lastPage";
import "./style/offline.css";

const TITLES = [
  ["/browse", "Browse"],
  ["/lend", "Lend an item"],
  ["/requests", "Requests"],
  ["/chats", "Chats"],
  ["/notifications", "Notifications"],
  ["/profile", "My profile"],
  ["/students/", "Student profile"],
  ["/admin", "Admin"],
  ["/settings/appearance", "Appearance"],
  ["/settings/notifications", "Notification settings"],
  ["/settings/security", "Password & security"],
  ["/settings/delete-account", "Delete account"],
  ["/settings/rules", "House rules"],
  ["/settings", "Settings"],
  ["/login", "Log in"],
  ["/signup", "Create account"],
  ["/forgot-password", "Reset password"],
  ["/reset-password", "New password"],
  ["/terms", "Terms and Conditions"],
  ["/privacy", "Privacy Policy"],
  ["/cookies", "Cookie Policy"],
];

// Small things every page should do:
// - start at the top when you open a new page (but keep your spot when you go Back),
// - name the browser tab after the page,
// - remember the last page, for the Back button in Settings,
// - tell the student when they lose their internet connection.
export default function RouteEffects() {
  const { pathname, search, hash } = useLocation();
  const navType = useNavigationType();
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    // POP = Back/Forward: the browser puts you back where you were.
    if (!hash && navType !== "POP") window.scrollTo(0, 0);

    const match = TITLES.find(([path]) => pathname.startsWith(path));
    document.title = match ? `${match[1]} · CSULends` : "CSULends";
  }, [pathname, hash, navType]);

  useEffect(() => rememberPage(pathname, search), [pathname, search]);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  if (online) return null;
  return (
    <div className="offline-banner" role="status">
      You're offline. Changes won't save until you reconnect.
    </div>
  );
}
