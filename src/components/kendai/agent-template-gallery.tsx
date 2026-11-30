import { Check, Presentation, FileText } from "lucide-react";
import { AGENT_STARTERS, GENERAL_STARTERS, PPT_THEMES, type PptThemeId } from "@/lib/agent-templates";
import type { Specialist } from "@/lib/agent-orchestrator";
export function AgentTemplateGallery({agent,theme,onTheme,onStarter,disabled=false}:{agent:Specialist | "chat";theme:PptThemeId;onTheme:(theme:PptThemeId)=>void;onStarter:(prompt:string)=>void;disabled?:boolean}) {
  return <section className="agent-template-gallery" aria-label="Template dan referensi agent">
    <div className="section-heading"><div><h2>{agent==="slides"?"Pilih template PowerPoint":"Template & referensi tugas"}</h2><p>{agent==="slides"?"Tema dipakai saat mengunduh PPTX. Pilih kapan saja sebelum ekspor.":"Pilih contoh untuk mengisi instruksi. Sunting sesuai kebutuhan sebelum mengirim."}</p></div></div>
    {agent==="slides"?<div className="agent-template-grid">{PPT_THEMES.map(t=><button type="button" key={t.id} className="agent-template-card" aria-pressed={theme===t.id} disabled={disabled} onClick={()=>onTheme(t.id)}>
      <div className="ppt-template-preview" style={{background:"#"+t.bg,color:"#"+t.title,borderColor:"#"+t.accent}} data-layout={t.layout}>
        <div className="ppt-template-accent" style={{background:"#"+t.accent}}/><div className="ppt-template-title">Judul Presentasi</div><div className="ppt-template-lines"><i style={{background:"#"+t.body}}/><i style={{background:"#"+t.body}}/><i style={{background:"#"+t.body}}/></div><div className="ppt-template-footer" style={{color:"#"+t.accent}}>KENDAI</div>
      </div>
      <span className="agent-template-name"><Presentation className="size-3 shrink-0"/>{t.name}{theme===t.id&&<Check className="size-3 text-primary ml-auto shrink-0"/>}</span><span className="agent-template-desc">{t.description}</span>
    </button>)}</div>:<div className="agent-template-grid">{(agent==="chat"?GENERAL_STARTERS:AGENT_STARTERS[agent]).map(t=><button type="button" key={t.name} className="agent-template-card" disabled={disabled} onClick={()=>onStarter(t.prompt)}>
      <div className="doc-template-preview"><FileText className="size-4 text-primary"/><strong>{t.name}</strong>{t.sections.map(s=><span key={s}>{s}</span>)}</div><span className="agent-template-name">{t.name}</span><span className="agent-template-desc">{t.description}</span>
    </button>)}</div>}
  </section>;
}
