import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import type { FreeUsage } from "@/lib/free-usage";

export function FreeSessionMeter({ usage, unavailable }: { usage?: FreeUsage; unavailable: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  // Use the server-provided remaining duration; local ticks only render the display.
  const [anchor, setAnchor] = useState(() => Date.now());
  useEffect(() => { setAnchor(Date.now()); }, [usage?.serverNow]);
  const elapsed = Math.max(0, now - anchor);
  const seconds = usage?.endsAt ? Math.max(0, Math.ceil((usage.endsAt - usage.serverNow - elapsed) / 1000)) : 0;
  const countdown = `${Math.floor(seconds / 60).toString().padStart(2,"0")}:${(seconds % 60).toString().padStart(2,"0")}`;
  const text = unavailable ? "Kuota belum dapat diperiksa" : !usage ? "Memeriksa kuota…" : seconds > 0 ? `Sisa sesi ${countdown}` : usage.sessionsRemaining > 0 ? "Sesi baru tersedia · 15 menit" : "Kuota habis · reset 00.00 WITA";
  return <div className="free-session-meter">
    <span className="flex items-center gap-1.5"><Clock3 className="size-3.5" aria-hidden="true" />{text}</span>
    {usage && <span>{usage.sessionsUsed}/3 sesi hari ini</span>}
  </div>;
}
