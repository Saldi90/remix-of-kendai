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
