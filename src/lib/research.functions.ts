import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildCrossrefUrl, buildOpenAlexUrl, normalizeDoi, uniqueWorks, uniqueOpenAlexWorks } from "./research";

// A modest per-instance throttle; production should add a shared distributed limiter.
const lastRequest = new Map<string, number>();
function throttle(userId: string) {
  const now = Date.now();
  for (const [id, time] of lastRequest) if (now - time > 60_000) lastRequest.delete(id);
  if (now - (lastRequest.get(userId) ?? 0) < 2000 || lastRequest.size >= 10000)
    throw new Error("Mohon beri jeda sebelum mencari lagi.");
  lastRequest.set(userId, now);
}
const querySchema = z.object({
  query: z.string().trim().min(3).max(250),
  mode: z.enum(["search", "doi"]),
  source: z.enum(["Crossref", "OpenAlex"]).default("Crossref"),
  fromYear: z.number().int().min(1900).max(2100).optional(),
  toYear: z.number().int().min(1900).max(2100).optional(),
  page: z.number().int().min(1).max(20).default(1),
}).refine(input => (!input.fromYear || !input.toYear || input.fromYear <= input.toYear) && (input.mode !== "doi" || !!normalizeDoi(input.query)), "Query atau rentang tahun tidak valid.");

export const searchResearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(querySchema)
  .handler(async ({ context, data }) => {
    throttle(context.userId);
    const openAlex = data.source === "OpenAlex";
    const url = openAlex ? buildOpenAlexUrl(data) : buildCrossrefUrl(data);
    const contact = process.env["CROSSREF_MAILTO"];
    if (!openAlex && contact) url.searchParams.set("mailto", contact);
    if (openAlex) {
      const key = process.env["OPENALEX_API_KEY"];
      if (!key) throw new Error("OpenAlex belum dikonfigurasi. Gunakan Crossref sementara.");
      url.searchParams.set("api_key", key);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json", "User-Agent": "KendAI/1.0 academic-metadata" }, redirect: "error" });
      if (response.status === 404 && data.mode === "doi") return { works: [], total: 0, page: 1, source: data.source };
      if (response.status === 429) throw new Error("Penyedia metadata membatasi permintaan. Coba kembali nanti.");
      if (!response.ok) throw new Error("Penyedia metadata belum dapat diakses.");
      const payload = await response.json();
      if (openAlex) {
        if (!payload || !Array.isArray(payload.results)) throw new Error("Respons OpenAlex tidak valid.");
        const works = uniqueOpenAlexWorks(payload.results);
        if (data.mode === "doi" && works.some(w => w.doi !== normalizeDoi(data.query))) throw new Error("DOI yang diterima tidak cocok.");
        const total = data.mode === "doi" ? works.length : Number.isFinite(payload.meta?.count) ? Math.max(0, payload.meta.count) : works.length;
        return { works, total, page: data.mode === "doi" ? 1 : data.page, source: data.source };
      }
      if (!payload || payload.status !== "ok" || !payload.message) throw new Error("Respons metadata tidak valid.");
      const message = payload.message;
      const works = uniqueWorks(data.mode === "doi" ? [message] : Array.isArray(message.items) ? message.items : []);
      if (data.mode === "doi" && works.some(w => w.doi !== normalizeDoi(data.query))) throw new Error("DOI yang diterima tidak cocok.");
      const total = data.mode === "doi" ? works.length : Number.isFinite(message["total-results"]) ? Math.max(0, message["total-results"]) : works.length;
      return { works, total, page: data.mode === "doi" ? 1 : data.page, source: "Crossref" as const };
    } catch (error) {
      if (controller.signal.aborted) throw new Error("Pencarian metadata melebihi batas waktu.");
      // Avoid propagating fetch errors containing a URL with an API secret.
      throw new Error("Pencarian metadata belum berhasil. Periksa konfigurasi dan coba kembali.");
    } finally { clearTimeout(timer); }
  });
