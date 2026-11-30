import { describe, it, expect } from "vitest";
import { validatedQueries, checkSourceMarkers, appendAgentSources } from "./research-agent";
import { normalizeWork } from "./research";
describe("bounded research agent", () => {
  it("limits planned queries and has a fallback", () => {
    expect(validatedQueries(["one","one","two","three"],"topic")).toEqual(["one","two"]);
    expect(validatedQueries(["\n","x"],"public topic")).toEqual(["public topic"]);
  });
  it("checks numbered source markers", () => {
    expect(checkSourceMarkers("Relevant [S1]",1)).toBe(true);
    expect(checkSourceMarkers("Relevant [S9]",1)).toBe(false);
    expect(checkSourceMarkers("No sources",1)).toBe(false);
    expect(checkSourceMarkers("No sources",0)).toBe(true);
  });
  it("appends actual source metadata and limitations", () => {
    const work = normalizeWork({DOI:"10.1234/example",title:["Recorded source"]})!;
    const result = appendAgentSources("Draft [S1]",[work],["example topic"]);
    expect(result).toContain("https://doi.org/10.1234/example");
    expect(result).toContain("Metadata bukan bukti");
  });
});
