import { describe, expect, it } from "vitest";
import { buildCrossrefUrl, normalizeDoi, normalizeWork, uniqueWorks, toRis, doiUrl, buildOpenAlexUrl, normalizeOpenAlexWork, toResearchMatrix, toBibTex } from "./research";
const fixture = { DOI: "10.1234/example", title: ["Example"], author: [{ family: "Doe", given: "Jane" }], published: { "date-parts": [[2024]] }, "container-title": ["Journal"], type: "journal-article" };
describe("research metadata", () => {
  it("normalizes DOI links", () => { expect(normalizeDoi("https://doi.org/10.1234/EXAMPLE")).toBe("10.1234/example"); expect(normalizeDoi("https://evil.example")).toBeNull(); });
  it("keeps lookup requests on Crossref", () => { const url = buildCrossrefUrl({ mode:"doi", query:"10.1234/a?x=y", page:1 }); expect(url.origin).toBe("https://api.crossref.org"); expect(url.search).toBe(""); expect(doiUrl("10.1234/a?x=y")).toContain("%3F"); });
  it("filters journal articles by years", () => { const url = buildCrossrefUrl({ mode:"search", query:"academic research", fromYear:2020, toYear:2025, page:2 }); expect(url.searchParams.get("filter")).toContain("from-pub-date:2020-01-01"); expect(url.searchParams.get("offset")).toBe("10"); });
  it("omits invalid records and deduplicates", () => { expect(normalizeWork({ title:["Missing DOI"] })).toBeNull(); expect(uniqueWorks([fixture, fixture, null])).toHaveLength(1); expect(normalizeWork(fixture)?.year).toBe(2024); });
  it("exports recorded fields without fabricating data", () => { const works = uniqueWorks([fixture]); expect(toRis(works)).toContain("DO  - 10.1234/example"); expect(toRis(works)).toContain("AU  - Doe, Jane"); expect(toRis(works)).not.toContain("VL  -"); });
});

describe("OpenAlex and research matrix", () => {
  it("keeps OpenAlex requests on the expected host", () => {
    const url = buildOpenAlexUrl({query:"test",mode:"search",fromYear:2020,page:2});
    expect(url.origin).toBe("https://api.openalex.org");
    expect(url.searchParams.get("filter")).toContain("from_publication_date:2020-01-01");
    expect(() => buildOpenAlexUrl({query:"10.1234/a,b",mode:"doi",page:1})).toThrow();
  });
  it("normalizes source-specific metadata", () => {
    const work = normalizeOpenAlexWork({doi:"https://doi.org/10.1234/example",display_name:"Example",publication_year:2024,authorships:[{author:{display_name:"Jane Doe"}}],cited_by_count:0,type:"article"});
    expect(work?.source).toBe("OpenAlex"); expect(work?.citationCount).toBe(0); expect(work?.authors).toEqual(["Jane Doe"]);
  });
  it("keeps unknown analysis empty and neutralizes spreadsheet formulas", () => {
    const works = uniqueWorks([{...fixture,title:["=1+1"]}]);
    const matrix = toResearchMatrix(works,{});
    expect(matrix).toContain("'=1+1"); expect(matrix).toContain("Belum ditelaah"); expect(matrix).toContain("Research gap potensial");
    expect(toResearchMatrix(works,{"10.1234/example":{method:"Survey"}})).toContain("Survey");
  });
  it("exports BibTeX with actual DOI and recorded authors", () => {
    const bib = toBibTex(uniqueWorks([fixture]));
    expect(bib).toContain("@article{kendai1"); expect(bib).toContain("doi = {10.1234/example}"); expect(bib).not.toContain("volume =");
  });
});
