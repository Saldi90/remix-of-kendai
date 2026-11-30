export const FREE_DAILY_CREDITS = 50;
export const FREE_REQUEST_COST = 1;
const DAY_MS = 24 * 60 * 60_000;
const WITA_OFFSET_MS = 8 * 60 * 60_000;
export function freeDayBounds(now: number) {
  const start = Math.floor((now + WITA_OFFSET_MS) / DAY_MS) * DAY_MS - WITA_OFFSET_MS;
  return { start, resetAt: start + DAY_MS };
}
// One credit for each recorded request, including failed and cancelled attempts.
// All chats and devices for the account share the daily quota.
export function calculateFreeUsage(timestamps: string[], now: number) {
  const { start, resetAt } = freeDayBounds(now);
  const count = timestamps.map(Date.parse).filter(t => Number.isFinite(t) && t >= start && t < resetAt).length;
  const used = count * FREE_REQUEST_COST;
  const creditsRemaining = Math.max(0, FREE_DAILY_CREDITS - used);
  return { creditsTotal: FREE_DAILY_CREDITS, creditsUsed: Math.min(FREE_DAILY_CREDITS, used), creditsRemaining, requestCount: count, resetAt, serverNow: now, allowed: creditsRemaining >= FREE_REQUEST_COST };
}
export type FreeUsage = ReturnType<typeof calculateFreeUsage>;

export type CreditState = "guest" | "loading" | "unavailable" | "exhausted" | "low" | "available";
export const CREDIT_EXHAUSTED_MESSAGE = "Kredit Free hari ini habis. Anda akan mendapatkan 50 kredit baru pukul 00.00 WITA.";
export const CREDIT_UNAVAILABLE_MESSAGE = "Saldo kredit belum dapat diverifikasi. Periksa koneksi dan coba lagi. Permintaan AI belum dapat dikirim.";
export function creditState(signedIn:boolean,usage:FreeUsage|undefined,failed:boolean):CreditState {
  if(!signedIn)return "guest";
  if(failed)return "unavailable";
  if(!usage)return "loading";
  if(!usage.allowed || usage.creditsRemaining < FREE_REQUEST_COST)return "exhausted";
  return usage.creditsRemaining<=5?"low":"available";
}
