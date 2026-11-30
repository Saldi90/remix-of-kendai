import { AlertTriangle, RefreshCw, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { creditState, CREDIT_EXHAUSTED_MESSAGE, CREDIT_UNAVAILABLE_MESSAGE, type FreeUsage } from "@/lib/free-usage";

export function FreeSessionMeter({ usage, unavailable, checking=false, onRetry }: { usage?: FreeUsage; unavailable: boolean; checking?: boolean; onRetry:()=>void }) {
  const state=creditState(true,usage,unavailable);
  if(state==="loading")return <div className="free-session-meter" role="status"><span className="flex items-center gap-1.5"><Zap className="size-3.5" aria-hidden="true"/>Memeriksa saldo kredit…</span></div>;
  if(state==="exhausted"||state==="unavailable"||state==="low"){
    const exhausted=state==="exhausted",failed=state==="unavailable";
    return <div className="credit-notice" data-state={state} role={state==="low"?"status":"alert"}>
      <AlertTriangle className="size-5 shrink-0" aria-hidden="true"/>
      <div className="min-w-0 flex-1">
        <strong>{exhausted?"Kredit Anda habis":failed?"Saldo kredit tidak tersedia":`Kredit hampir habis · ${usage?.creditsRemaining} tersisa`}</strong>
        <p>{exhausted?CREDIT_EXHAUSTED_MESSAGE:failed?CREDIT_UNAVAILABLE_MESSAGE:"Gunakan sisa kredit untuk tugas prioritas. Kredit diperbarui pukul 00.00 WITA."}</p>
        {exhausted&&<p>Anda tetap dapat membaca riwayat, menulis draf, dan mengunduh hasil pekerjaan.</p>}
        {(exhausted||failed)&&<Button type="button" size="sm" variant="outline" className="mt-2" disabled={checking} onClick={onRetry}><RefreshCw className="size-3" aria-hidden="true"/>{checking?"Memeriksa…":exhausted?"Periksa saldo":"Coba lagi"}</Button>}
      </div>
      {!failed&&usage&&<span className="credit-notice-count">{usage.creditsRemaining}/{usage.creditsTotal}</span>}
    </div>;
  }
  return <div className="free-session-meter" role="status">
    <span className="flex items-center gap-1.5"><Zap className="size-3.5" aria-hidden="true" />{usage?.creditsRemaining} kredit Free tersisa</span>
    <span>{usage?.creditsUsed}/{usage?.creditsTotal} digunakan</span>
  </div>;
}
