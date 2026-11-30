export type ResearchWork = {
  doi: string;
  source?: "Crossref" | "OpenAlex";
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
  return { doi, source: "Crossref", title, authors, year, journal: first(item["container-title"]), type: clean(item.type, 50), volume: clean(item.volume, 50), issue: clean(item.issue, 50), pages: clean(item.page, 100), citationCount: typeof count === "number" && Number.isFinite(count) && count >= 0 ? count : null };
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

export type ResearchSource = "Crossref" | "OpenAlex";
export function buildOpenAlexUrl(input: { query: string; mode: "search" | "doi"; fromYear?: number; toYear?: number; page: number }): URL {
  const url = new URL("https://api.openalex.org/works");
  const filters: string[] = [];
  if (input.mode === "doi") {
    const doi = normalizeDoi(input.query);
    // Prevent filter syntax injection. Crossref supports unusual DOI suffixes via its exact endpoint.
    if (!doi || /[,|!]/.test(doi)) throw new Error("Gunakan Crossref untuk format DOI ini.");
    filters.push("doi:https://doi.org/" + doi);
  } else {
    url.searchParams.set("search", input.query);
    filters.push("type:article", "has_doi:true");
    if (input.fromYear) filters.push("from_publication_date:" + input.fromYear + "-01-01");
    if (input.toYear) filters.push("to_publication_date:" + input.toYear + "-12-31");
  }
  url.searchParams.set("filter", filters.join(","));
  url.searchParams.set("per_page", input.mode === "doi" ? "1" : "10");
  url.searchParams.set("page", String(input.mode === "doi" ? 1 : input.page));
  url.searchParams.set("select", "doi,display_name,authorships,publication_year,primary_location,type,biblio,cited_by_count");
  return url;
}
export function normalizeOpenAlexWork(raw: unknown): ResearchWork | null {
  const item = record(raw);
  const doi = normalizeDoi(clean(item.doi, 250));
  const title = clean(item.display_name);
  if (!doi || !title) return null;
  const authors = Array.isArray(item.authorships) ? item.authorships.slice(0,100).map(a => clean(record(record(a).author).display_name)).filter(Boolean) : [];
  const year = typeof item.publication_year === "number" && Number.isInteger(item.publication_year) && item.publication_year >= 1000 && item.publication_year <= 9999 ? item.publication_year : null;
  const biblio = record(item.biblio);
  const start = clean(biblio.first_page, 50), end = clean(biblio.last_page, 50);
  const count = item.cited_by_count;
  return { doi, source: "OpenAlex", title, authors, year, journal: clean(record(record(item.primary_location).source).display_name), type: item.type === "article" ? "journal-article" : clean(item.type,50), volume: clean(biblio.volume,50), issue: clean(biblio.issue,50), pages: [start, end !== start ? end : ""].filter(Boolean).join("-"), citationCount: typeof count === "number" && Number.isFinite(count) && count >= 0 ? count : null };
}
export function uniqueOpenAlexWorks(items: unknown[]): ResearchWork[] {
  const seen = new Set<string>();
  return items.flatMap(item => {
    const work = normalizeOpenAlexWork(item);
    if (!work || seen.has(work.doi)) return [];
    seen.add(work.doi);
    return [work];
  });
}
export const REVIEW_FIELDS = [
  { key: "objective", label: "Tujuan penelitian" },
  { key: "method", label: "Metode" },
  { key: "sample", label: "Sampel / data" },
  { key: "findings", label: "Temuan utama" },
  { key: "limitations", label: "Keterbatasan" },
  { key: "gap", label: "Research gap potensial" },
  { key: "evidence", label: "Halaman / bukti" },
] as const;
export type ReviewField = typeof REVIEW_FIELDS[number]["key"];
export type ReviewNotes = Partial<Record<ReviewField, string>>;
export type ReviewMatrix = Record<string, ReviewNotes>;
// Prefix spreadsheet formula-like values, including imported bibliographic metadata.
function csvCell(raw: unknown): string {
  let value = String(raw ?? "");
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value)) value = "'" + value;
  return '"' + value.replace(/"/g, '""') + '"';
}
export function toResearchMatrix(works: ResearchWork[], notes: ReviewMatrix): string {
  const header = ["DOI","Judul","Penulis","Tahun","Jurnal","Sumber metadata","Status telaah", ...REVIEW_FIELDS.map(field => field.label)];
  return "\uFEFF" + [header, ...works.map(work => {
    const entry = notes[work.doi] ?? {};
    const reviewed = REVIEW_FIELDS.some(field => !!entry[field.key]?.trim());
    return [work.doi,work.title,work.authors.join("; "),work.year ?? "",work.journal,work.source ?? "Crossref",reviewed ? "Catatan pengguna (belum diverifikasi)" : "Belum ditelaah",...REVIEW_FIELDS.map(field => entry[field.key] ?? "")];
  })].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
// BibTeX output preserves supplied metadata, not inferred authors or dates.
function bibValue(value: string): string {
  return clean(value,1000).replace(/\\/g,"\\textbackslash{}").replace(/[{}%&#_$]/g, c => "\\" + c).replace(/~/g,"\\textasciitilde{}").replace(/\^/g,"\\textasciicircum{}");
}
export function toBibTex(works: ResearchWork[]): string {
  return works.map((work,i) => {
    const fields: [string,string][] = [["title",work.title],["author",work.authors.join(" and ")],["year",work.year ? String(work.year) : ""],["journal",work.journal],["volume",work.volume],["number",work.issue],["pages",work.pages],["doi",work.doi],["url",doiUrl(work.doi)]];
    return "@" + (work.type === "journal-article" ? "article" : "misc") + "{kendai" + (i+1) + ",\n" + fields.filter(([,value]) => !!value).map(([key,value]) => "  " + key + " = {" + bibValue(value) + "}").join(",\n") + "\n}";
  }).join("\n\n") + "\n";
}
