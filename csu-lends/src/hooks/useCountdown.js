import { useEffect, useState } from "react";

// Milliseconds left until `target` (an ISO date). Updates every 15 seconds. null if no target.
export default function useCountdown(target) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!target) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [target]);

  return target ? new Date(target).getTime() - now : null;
}
