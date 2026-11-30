import { describe, expect, it } from "vitest";
import { calculateFreeUsage, freeDayBounds, FREE_DAILY_CREDITS, creditState } from "./free-usage";
const start = Date.parse("2026-11-30T00:00:00+08:00");
const stamp = (offset: number) => new Date(start + offset).toISOString();
describe("account-wide daily free credits", () => {
  it("grants 50 credits", () => expect(calculateFreeUsage([], start).creditsRemaining).toBe(50));
  it("counts each recorded request even within the same minute", () => expect(calculateFreeUsage([stamp(0),stamp(1)],start+1000).creditsRemaining).toBe(48));
  it("allows the 50th request and rejects further attempts", () => {
    const events=Array.from({length:FREE_DAILY_CREDITS},(_,i)=>stamp(i));
    expect(calculateFreeUsage(events.slice(0,49),start+1000).allowed).toBe(true);
    expect(calculateFreeUsage(events,start+1000).allowed).toBe(false);
    expect(calculateFreeUsage([...events,stamp(100)],start+1000).creditsRemaining).toBe(0);
  });
  it("resets at midnight WITA without carrying balance", () => {
    const reset = freeDayBounds(start).resetAt;
    expect(calculateFreeUsage([stamp(0),stamp(1)],reset).creditsRemaining).toBe(50);
    expect(calculateFreeUsage([new Date(reset-1).toISOString()],reset-1).creditsRemaining).toBe(49);
  });
  it("ignores invalid and out-of-day timestamps",()=>expect(calculateFreeUsage(["invalid",stamp(-1),stamp(86400000)],start).creditsRemaining).toBe(50));
});

it("distinguishes guest, loading, unavailable, low and exhausted balances",()=>{
 const full=calculateFreeUsage([],start);
 const low=calculateFreeUsage(Array.from({length:45},(_,i)=>stamp(i)),start+1000);
 const empty=calculateFreeUsage(Array.from({length:50},(_,i)=>stamp(i)),start+1000);
 expect(creditState(false,empty,false)).toBe("guest");
 expect(creditState(true,undefined,false)).toBe("loading");
 expect(creditState(true,empty,true)).toBe("unavailable");
 expect(creditState(true,full,false)).toBe("available");
 expect(creditState(true,low,false)).toBe("low");
 expect(creditState(true,empty,false)).toBe("exhausted");
});
