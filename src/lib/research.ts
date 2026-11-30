export type ResearchWork = {
  doi: string;
  title: string;
  authors: string[];
  year: number | null;
  journal: string;
  type: string;
  volume: string;
  issue: string;
  pages: string;
  citationCount: number | null;
};

export function normalizeDoi(value: string): string | null {
  const doi = value.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "");
  return doi.length <= 250 && /^10\.\d{4,9}\/[^\s\x00-\x1f\x7f]+$/i.test(doi) ? doi.toLowerCase() : null;
}
export function doiUrl(doi: string): string {
  return "https://doi.org/" + doi.split("/").map(encodeURIComponent).join("/");
}
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function clean(value: unknown, max = 500): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
}
function first(value: unknown): string {
  return Array.isArray(value) ? clean(value[0]) : "";
}
export function normalizeWork(raw: unknown): ResearchWork | null {
  const item = record(raw);
  const doi = normalizeDoi(clean(item.DOI, 250));
  const title = first(item.title);
  if (!doi || !title) return null;
  const authors = Array.isArray(item.author) ? item.author.slice(0, 100).map(rawAuthor => {
    const a = record(rawAuthor);
    return clean(a.name) || [clean(a.family), clean(a.given)].filter(Boolean).join(", ");
  }).filter(Boolean) : [];
  const date = record(item.published ?? item.issued)["date-parts"];
  const year = Array.isArray(date) && Array.isArray(date[0]) && Number.isInteger(date[0][0]) && date[0][0] >= 1000 && date[0][0] <= 9999 ? Number(date[0][0]) : null;
  const count = item["is-referenced-by-count"];
  return { doi, title, authors, year, journal: first(item["container-title"]), type: clean(item.type, 50), volume: clean(item.volume, 50), issue: clean(item.issue, 50), pages: clean(item.page, 100), citationCount: typeof count === "number" && Number.isFinite(count) && count >= 0 ? count : null };
}
export function uniqueWorks(items: unknown[]): ResearchWork[] {
  const seen = new Set<string>();
  return items.flatMap(item => {
    const work = normalizeWork(item);
    if (!work || seen.has(work.doi)) return [];
    seen.add(work.doi);
    return [work];
  });
}
export function buildCrossrefUrl(input: { query: string; mode: "search" | "doi"; fromYear?: number; toYear?: number; page: number }): URL {
  if (input.mode === "doi") {
    const doi = normalizeDoi(input.query);
    if (!doi) throw new Error("DOI tidak valid.");
    return new URL("https://api.crossref.org/works/" + encodeURIComponent(doi));
  }
  const url = new URL("https://api.crossref.org/works");
  url.searchParams.set("query.bibliographic", input.query);
  url.searchParams.set("rows", "10");
  url.searchParams.set("offset", String((input.page - 1) * 10));
  const filters = ["type:journal-article"];
  if (input.fromYear) filters.push("from-pub-date:" + input.fromYear + "-01-01");
  if (input.toYear) filters.push("until-pub-date:" + input.toYear + "-12-31");
  url.searchParams.set("filter", filters.join(","));
  return url;
}
// RIS is a bibliographic exchange format, not a claim of APA compliance.
export function toRis(works: ResearchWork[]): string {
  const line = (tag: string, value: string) => tag + "  - " + clean(value, 1000);
  return works.map(w => [
    line("TY", w.type === "journal-article" ? "JOUR" : w.type === "book" ? "BOOK" : w.type === "proceedings-article" ? "CPAPER" : "GEN"),
    line("TI", w.title),
    ...w.authors.map(a => line("AU", a)),
    ...(w.year ? [line("PY", String(w.year))] : []),
    ...(w.journal ? [line("JO", w.journal)] : []),
    ...(w.volume ? [line("VL", w.volume)] : []),
    ...(w.issue ? [line("IS", w.issue)] : []),
    ...(w.pages ? [line("SP", w.pages)] : []),
    line("DO", w.doi), line("UR", doiUrl(w.doi)), "ER  - ",
  ].join("\r\n")).join("\r\n\r\n") + "\r\n";
}
export function referenceText(work: ResearchWork): string {
  return [work.authors.length ? work.authors.join("; ") : "Penulis tidak tercatat", work.year ? "(" + work.year + ")." : "(tahun tidak tercatat).", work.title + ".", work.journal, doiUrl(work.doi)].filter(Boolean).join(" ");
}
