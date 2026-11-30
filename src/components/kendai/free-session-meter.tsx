import { Zap } from "lucide-react";
import type { FreeUsage } from "@/lib/free-usage";
export function FreeSessionMeter({ usage, unavailable }: { usage?: FreeUsage; unavailable: boolean }) {
  const text = unavailable ? "Kredit belum dapat diperiksa" : !usage ? "Memeriksa kredit…" : usage.allowed ? `${usage.creditsRemaining} kredit Free tersisa` : "Kredit habis · reset 00.00 WITA";
  return <div className="free-session-meter">
    <span className="flex items-center gap-1.5"><Zap className="size-3.5" aria-hidden="true" />{text}</span>
    {usage && !unavailable && <span>{usage.creditsUsed}/{usage.creditsTotal} digunakan</span>}
  </div>;
}
