import { z } from "zod";
import { FREE_CHAT_MODEL } from "./chat-models";
import { MAX_DOCUMENT_BASE64, validChatDocument } from "./chat-documents";
import { AGENT_MODES } from "./agent-orchestrator";
import { GraduationCap, BookOpen, Search, Presentation, Layers3, Palette, BarChart3, BrainCircuit } from "lucide-react";
import type { Specialist } from "./agent-orchestrator";
export const modules = [
  {
    id: "academic",
    name: "Academic Agent",
    subtitle: "Dari ide hingga karya ilmiah.",
    description: "Skripsi, tesis, disertasi & proposal penelitian.",
    icon: GraduationCap,
    tone: "blue",
    category: "Akademik",
    prompt: "Bantu saya menyusun kerangka penelitian akademik.",
  },
  {
    id: "journal",
    name: "Journal Agent",
    subtitle: "Publikasi dengan perspektif baru.",
    description: "Draf artikel, review & persiapan manuskrip.",
    icon: BookOpen,
    tone: "violet",
    category: "Akademik",
    prompt: "Bantu saya merancang struktur artikel ilmiah.",
  },
  {
    id: "research",
    name: "Research Agent",
    subtitle: "Temukan dasar bagi ide Anda.",
    description: "Pencarian literatur Crossref/OpenAlex, DOI & matriks penelitian.",
    icon: Search,
    tone: "cyan",
    category: "Riset",
    prompt: "Bantu saya mengidentifikasi kemungkinan research gap.",
  },
  {
    id: "teaching",
    name: "Teaching Agent",
    subtitle: "Mengajar lebih bermakna.",
    description: "RPS OBE, modul ajar & materi pembelajaran.",
    icon: Layers3,
    tone: "green",
    category: "Pendidikan",
    prompt: "Bantu saya menyusun tujuan pembelajaran berbasis OBE.",
  },
  {
    id: "slides",
    name: "Slides Agent",
    subtitle: "Ide hebat, presentasi memikat.",
    description: "Storyboard, catatan penyaji & ekspor PowerPoint editable.",
    icon: Presentation,
    tone: "amber",
    category: "Kreatif",
    prompt: "Bantu saya membuat outline presentasi akademik.",
  },
  {
    id: "studio",
    name: "Creative Agent",
    subtitle: "Berikan bentuk pada imajinasi.",
    description: "Poster dan infografis editable, desain lokal & brief ilustrasi.",
    icon: Palette,
    tone: "violet",
    category: "Kreatif",
    prompt: "Bantu saya menyusun konsep infografis pendidikan.",
  },
  { id: "data", name: "Data Agent", subtitle: "Temukan makna dalam data.", description: "Statistik, reliabilitas, ANOVA, uji nonparametrik & matriks korelasi.", icon: BarChart3, tone: "cyan", category: "Analitik", prompt: "Bantu saya merancang analisis data penelitian." },
  { id: "personal", name: "Personal Agent", subtitle: "Kelola tugas akademik Anda.", description: "Perencanaan akademik, checklist proyek, tenggat & progres.", icon: BrainCircuit, tone: "blue", category: "Produktivitas", prompt: "Bantu saya merencanakan pekerjaan akademik." },
];
export function availableAgent(id: string): Specialist | undefined {
  return id === "research" || id === "academic" || id === "journal" || id === "teaching" || id === "slides" || id === "studio" || id === "personal" ? id : undefined;
}
export function agentCardStatus(id: string): string {
  return id === "studio" ? "VISUAL" : id === "personal" ? "PROYEK" : id === "data" ? "ANALISIS" : id === "research" ? "RISET" : id === "slides" ? "PPTX" : availableAgent(id) ? "DRAF" : "COMING SOON";
}
export const chatSchema = z.object({
  model: z.string().min(1).max(100).default(FREE_CHAT_MODEL),
  conversationId: z.string().uuid().optional(),
  agentMode: z.enum(AGENT_MODES).optional(),
  agentTopic: z.string().trim().min(3).max(180).optional(),
  prompt: z.string().trim().min(1).max(12000),
  document: z.object({ filename: z.string().min(1).max(160), base64: z.string().min(1).max(MAX_DOCUMENT_BASE64) }).refine(validChatDocument, "Lampiran tidak valid.").optional(),
});
export const profileSchema = z.object({
  full_name: z.string().max(100),
  username: z.string().max(60).nullable(),
  institution: z.string().max(200),
  faculty: z.string().max(150),
  study_program: z.string().max(150),
  profession: z.string().max(60),
  discipline: z.string().max(150),
  country: z.string().max(80),
  language: z.enum(["id", "en"]),
  citation_style: z.enum(["APA 7", "IEEE", "Harvard", "Vancouver", "MLA", "Chicago"]),
  theme: z.enum(["dark", "light", "system"]),
  animation: z.enum(["Ultra", "Optimal", "Lite", "Static"]),
  font_size: z.number().int().min(12).max(20),
});
export function metadata(title: string, description: string) {
  return {
    meta: [
      { title: `${title} — KendAI` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — KendAI` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
export const TRIAL_CREDITS = 100;
export const DEFAULT_SIDEBAR_OPEN = false;
