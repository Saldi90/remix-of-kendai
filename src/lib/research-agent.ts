import { doiUrl, type ResearchWork } from "./research";

export type AgentStage = "routing" | "planning" | "searching" | "writing" | "checking" | "complete";
export const AGENT_STAGES: { id: AgentStage; label: string }[] = [
  { id: "routing", label: "Memilih agent" },
  { id: "planning", label: "Merencanakan tugas" },
  { id: "searching", label: "Mencari literatur Crossref" },
  { id: "writing", label: "Menyusun jawaban" },
  { id: "checking", label: "Memeriksa hasil" },
  { id: "complete", label: "Tugas selesai" },
];
export function validatedQueries(raw: unknown, topic: string): string[] {
  const candidates = Array.isArray(raw) ? raw : [];
  const result = [...new Set(candidates.filter((q): q is string => typeof q === "string").map(q => q.trim()).filter(q => q.length >= 3 && q.length <= 180 && !/[\u0000-\u001f\u007f]/.test(q)))].slice(0, 2);
  return result.length ? result : [topic.slice(0,180)];
}
export function agentEvidence(works: ResearchWork[]) {
  return works.slice(0,8).map((w,i) => ({ id: "S"+(i+1), title: w.title, authors: w.authors.slice(0,8), year: w.year, journal: w.journal, doi: w.doi }));
}
export function checkSourceMarkers(answer: string, count: number): boolean {
  const markers = [...answer.matchAll(/\[S(\d+)\]/gi)];
  return markers.every(m => Number(m[1]) >= 1 && Number(m[1]) <= count) && (count === 0 || markers.length > 0);
}
function plain(value: string) {
  return value.replace(/[\r\n]/g," ").replace(/[\\[\]<>*_|]/g, "\\$&");
}
export function appendAgentSources(answer: string, works: ResearchWork[], queries: string[]): string {
  const sources = agentEvidence(works);
  const lines = sources.map(s => "- ["+s.id+"] " + plain(s.title) + (s.year ? " ("+s.year+")" : "") + " — " + doiUrl(s.doi));
  return answer + "\n\n---\n**Catatan proses Agent**\n\nKata kunci: " + queries.map(plain).join("; ") + "\n\n" + (lines.length ? "**Metadata yang diperoleh dari Crossref**\n\n" + lines.join("\n") : "Tidak ditemukan metadata yang cocok.") + "\n\nMetadata bukan bukti bahwa teks lengkap, metode, hasil, atau kualitas studi telah diverifikasi.";
}
