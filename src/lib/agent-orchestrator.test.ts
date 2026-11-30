import { describe,it,expect } from "vitest";
import { resolveAgent, normalizeTaskPlan, inspectStructure, finalizeDraft, AGENTS, taskMessage } from "./agent-orchestrator";
describe("multi-agent orchestration",()=>{
  it("routes explicit and automatic modes",()=>{
    expect(resolveAgent("chat","Buat RPS")).toBeNull();
    expect(resolveAgent("journal","Buat RPS")).toBe("journal");
    expect(resolveAgent("auto","Buat RPS OBE")).toBe("teaching");
    expect(resolveAgent("auto","Buat presentasi penelitian")).toBe("slides");
    expect(resolveAgent("auto","Carikan literatur pendidikan")).toBe("research");
    expect(resolveAgent("auto","Telaah manuskrip jurnal")).toBe("journal");
    expect(resolveAgent("auto","Susun proposal tesis")).toBe("academic");
    expect(resolveAgent("auto","Buat infografis pendidikan")).toBe("studio");
    expect(resolveAgent("studio","Poster akademik")).toBe("studio");
    expect(resolveAgent("auto","Buat jadwal penelitian")).toBe("personal");
    expect(resolveAgent("personal","Buat RPS")).toBe("personal");
  });
  it("bounds plans and uses a deterministic fallback",()=>{
    expect(normalizeTaskPlan(["one","one"],"teaching")).toEqual(AGENTS.teaching.sections);
    expect(normalizeTaskPlan(["one","two","three","four","five","six"],"academic")).toHaveLength(5);
  });
  it("reports actual structure, not scientific correctness",()=>{
    const result=inspectStructure("## Konteks pembelajaran\nText","teaching");
    expect(result.found).toBe(1);
    expect(result.missing).toContain("Asesmen dan rubrik");
    expect(finalizeDraft("Draft","teaching")).toContain("0/4 bagian ditemukan");
  });
  it("marks specialist and public topic in saved conversation",()=>{
    expect(taskMessage("task","research","public")).toContain("[Research Agent: public]");
    expect(taskMessage("task","chat")).toBe("task");
  });
});
