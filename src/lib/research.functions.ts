import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildCrossrefUrl, normalizeDoi, uniqueWorks } from "./research";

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
  fromYear: z.number().int().min(1900).max(2100).optional(),
  toYear: z.number().int().min(1900).max(2100).optional(),
  page: z.number().int().min(1).max(20).default(1),
}).refine(input => (!input.fromYear || !input.toYear || input.fromYear <= input.toYear) && (input.mode !== "doi" || !!normalizeDoi(input.query)), "Query atau rentang tahun tidak valid.");

export const searchResearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(querySchema)
  .handler(async ({ context, data }) => {
    throttle(context.userId);
    const url = buildCrossrefUrl(data);
    const contact = process.env["CROSSREF_MAILTO"];
    if (contact) url.searchParams.set("mailto", contact);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json", "User-Agent": "KendAI/1.0 academic-metadata" }, redirect: "error" });
      if (response.status === 404 && data.mode === "doi") return { works: [], total: 0, page: 1, source: "Crossref" as const };
      if (response.status === 429) throw new Error("Crossref sedang membatasi permintaan. Coba kembali nanti.");
      if (!response.ok) throw new Error("Crossref belum dapat diakses.");
      const payload = await response.json();
      if (!payload || payload.status !== "ok" || !payload.message) throw new Error("Respons metadata tidak valid.");
      const message = payload.message;
      const works = uniqueWorks(data.mode === "doi" ? [message] : Array.isArray(message.items) ? message.items : []);
      if (data.mode === "doi" && works.some(w => w.doi !== normalizeDoi(data.query))) throw new Error("DOI yang diterima tidak cocok.");
      const total = data.mode === "doi" ? works.length : Number.isFinite(message["total-results"]) ? Math.max(0, message["total-results"]) : works.length;
      return { works, total, page: data.mode === "doi" ? 1 : data.page, source: "Crossref" as const };
    } catch (error) {
      if (controller.signal.aborted) throw new Error("Pencarian Crossref melebihi batas waktu.");
      throw error;
    } finally { clearTimeout(timer); }
  });
