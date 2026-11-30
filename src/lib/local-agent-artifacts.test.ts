import { describe,it,expect } from "vitest";
import { parseVisualDraft,visualSvg } from "./creative-visual";
import { parseProjectPlan,validateProject,validDue } from "./project-plan";
describe("local agent artifacts",()=>{
 it("parses structured visual and escapes unsafe SVG text",()=>{const v=parseVisualDraft("## Naskah dan struktur\nJudul: A <script>\nSubjudul: Topik\n### Satu\nIsi pertama\n### Dua\nIsi kedua\nSumber: Data pengguna\n## Arahan desain");expect(v?.blocks.length).toBe(2);const svg=visualSvg(v!,"academic","poster");expect(svg).toContain("&lt;script&gt;");expect(svg).not.toContain("<script>");});
 it("parses task plan and rejects invalid dates and duplicate IDs",()=>{const p=parseProjectPlan("## Rencana tugas\n- Telaah | 2027-01-02\n- Analisis | tanpa tenggat\n## Jadwal dan prioritas");expect(p?.tasks.length).toBe(2);expect(validDue("2026-02-30")).toBe(false);expect(validateProject(p).tasks[1].due).toBe("");expect(()=>validateProject({title:"P",tasks:[p!.tasks[0],p!.tasks[0]]})).toThrow();});
});
