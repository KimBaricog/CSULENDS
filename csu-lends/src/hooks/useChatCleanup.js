import { useEffect } from "react";
import useSession from "./useSession";
import { runChatCleanup } from "../lib/chatCleanup";

// Keeps chat storage tidy in the background while students use the app.
export default function useChatCleanup() {
  const { session } = useSession();
  const userId = session?.user?.id;

  useEffect(() => {
    if (userId) runChatCleanup(userId);
  }, [userId]);
}
