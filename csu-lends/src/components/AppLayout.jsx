import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import BottomNav from "./BottomNav";
import { AppDataProvider } from "../context/AppData";
import useHeartbeat from "../hooks/useHeartbeat";
import useChatCleanup from "../hooks/useChatCleanup";
import { installGlobalErrorLogging } from "../lib/logError";
import "./style/applayout.css";

// Wraps every page a logged-in student sees.
// Adds the bottom navigation on phones, notifications and chat counts, the "online" heartbeat,
// background cleanup of old chat photos, and error reporting.
export default function AppLayout() {
  useHeartbeat();
  useChatCleanup();
  useEffect(() => installGlobalErrorLogging(), []);

  return (
    <AppDataProvider>
      <div className="applayout">
        <Outlet />
        <BottomNav />
      </div>
    </AppDataProvider>
  );
}
