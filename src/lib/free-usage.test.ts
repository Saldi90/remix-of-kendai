import { describe, expect, it } from "vitest";
import { calculateFreeUsage, freeDayBounds, FREE_SESSION_MS } from "./free-usage";
const start = Date.parse("2026-11-30T00:00:00+08:00");
const stamp = (offset: number) => new Date(start + offset).toISOString();
describe("account-wide free usage", () => {
  it("starts empty", () => expect(calculateFreeUsage([], start).sessionsRemaining).toBe(3));
  it("groups requests within one 15-minute window", () => {
    const state = calculateFreeUsage([stamp(0), stamp(1000)], start+2000);
    expect(state.sessionsUsed).toBe(1);
    expect(state.endsAt).toBe(start+FREE_SESSION_MS);
  });
  it("allows three windows and denies a fourth after expiry", () => {
    const state = calculateFreeUsage([stamp(0),stamp(FREE_SESSION_MS),stamp(2*FREE_SESSION_MS)], start+3*FREE_SESSION_MS);
    expect(state.sessionsUsed).toBe(3);
    expect(state.allowed).toBe(false);
  });
  it("allows an active third window", () => expect(calculateFreeUsage([stamp(0),stamp(FREE_SESSION_MS),stamp(2*FREE_SESSION_MS)], start+2*FREE_SESSION_MS+1).allowed).toBe(true));
  it("resets at midnight WITA", () => {
    const reset = freeDayBounds(start).resetAt;
    expect(calculateFreeUsage([stamp(0)],reset).sessionsUsed).toBe(0);
    expect(calculateFreeUsage([new Date(reset-1000).toISOString()],reset-500).endsAt).toBe(reset);
  });
});
