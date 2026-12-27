import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import BottomNav from "./BottomNav";
import PickupPrompt from "./PickupPrompt";
import { AppDataProvider } from "../context/AppData";
import useHeartbeat from "../hooks/useHeartbeat";
import useChatCleanup from "../hooks/useChatCleanup";
import { installGlobalErrorLogging } from "../lib/logError";
import "./style/applayout.css";

// Wraps every page a logged-in student sees.
// Adds the bottom navigation on phones, the "Did you get it?" question, notifications and chat counts, the "online" heartbeat,
// background cleanup of old chat photos, and error reporting.
export default function AppLayout() {
  useHeartbeat();
  useChatCleanup();
  useEffect(() => installGlobalErrorLogging(), []);

  return (
    <AppDataProvider>
      <div className="applayout">
        <PickupPrompt />
        <Outlet />
        <BottomNav />
      </div>
    </AppDataProvider>
  );
}
