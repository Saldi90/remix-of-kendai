export const FREE_SESSION_MS = 15 * 60_000;
export const FREE_SESSIONS_PER_DAY = 3;
const DAY_MS = 24 * 60 * 60_000;
const WITA_OFFSET_MS = 8 * 60 * 60_000;

export function freeDayBounds(now: number) {
  const start = Math.floor((now + WITA_OFFSET_MS) / DAY_MS) * DAY_MS - WITA_OFFSET_MS;
  return { start, resetAt: start + DAY_MS };
}

// Windows begin on the first recorded request, not when the user opens a page.
// The account shares all windows across all chats and devices.
export function calculateFreeUsage(timestamps: string[], now: number) {
  const { start, resetAt } = freeDayBounds(now);
  const times = timestamps.map(Date.parse).filter(t => Number.isFinite(t) && t >= start && t < resetAt && t <= now).sort((a,b) => a-b);
  let sessionsUsed = 0;
  let lastEnd = 0;
  for (const time of times) {
    if (time < lastEnd) continue;
    if (sessionsUsed >= FREE_SESSIONS_PER_DAY) break;
    sessionsUsed++;
    lastEnd = Math.min(time + FREE_SESSION_MS, resetAt);
  }
  const endsAt = lastEnd > now ? lastEnd : null;
  return {
    sessionsUsed,
    sessionsRemaining: FREE_SESSIONS_PER_DAY - sessionsUsed,
    endsAt,
    resetAt,
    serverNow: now,
    allowed: endsAt !== null || sessionsUsed < FREE_SESSIONS_PER_DAY,
  };
}
export type FreeUsage = ReturnType<typeof calculateFreeUsage>;
