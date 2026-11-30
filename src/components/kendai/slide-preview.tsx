import { useEffect,useState } from "react";
import { getPptTheme, type PptThemeId } from "@/lib/agent-templates";
import type { SlideDraft } from "@/lib/powerpoint-export";
import type { SlideVisual } from "@/lib/slide-visuals";
import { BookOpen, Search, Cpu, Scale, HeartPulse, Leaf, Grid3X3, Shapes } from "lucide-react";
const ICONS={education:BookOpen,research:Search,technology:Cpu,law:Scale,health:HeartPulse,environment:Leaf,data:Grid3X3,general:Shapes};
function PreviewImage({visual}:{visual:Extract<SlideVisual,{kind:"image"}>}) {
  const [url,setUrl]=useState("");
  useEffect(()=>{const next=URL.createObjectURL(new Blob([new Uint8Array(visual.bytes)],{type:"image/png"}));setUrl(next);return()=>URL.revokeObjectURL(next);},[visual.bytes]);
  return <div className="slide-preview-image">{url&&<img src={url} alt={visual.caption||"Visual slide"}/>}<small>{visual.caption}</small></div>;
}
export function SlidePreview({slide,visual,theme,index,total}:{slide:SlideDraft;visual?:SlideVisual;theme:PptThemeId;index:number;total:number}) {
 const t=getPptTheme(theme);
 const Icon=visual?.kind==="illustration"?ICONS[visual.subject]:null;
 const maximum=visual?.kind==="chart"?Math.max(...visual.rows.map(row=>row.value),1e-12):1;
 return <div className="slide-editor-preview" style={{background:"#"+t.bg,color:"#"+t.title,borderColor:"#"+t.accent}} data-layout={t.layout}>
  <div className="slide-preview-rule" style={{background:"#"+t.accent}}/>
  <h3>{slide.title||"Judul slide"}</h3>
  <div className={"slide-preview-content"+(visual?" has-visual":"")}>
    <ul style={{color:"#"+t.body}}>{slide.bullets.map((b,i)=><li key={i}>{b}</li>)}</ul>
    {visual?.kind==="chart"?<div className="slide-preview-chart"><strong>{visual.unit||"Nilai"}</strong>{visual.rows.map(row=><div key={row.label} className="slide-preview-chart-row"><span>{row.label}</span><div><i style={{width:100*row.value/maximum+"%",background:"#"+t.accent}}/></div><span>{row.value}</span></div>)}<small>Sumber: {visual.source}</small></div>:visual?.kind==="diagram"?<div className="slide-preview-diagram">{visual.items.map((item,i)=><span key={i} style={{borderColor:"#"+t.accent}}>{item}</span>)}</div>:visual?.kind==="image"?<PreviewImage visual={visual}/>:Icon?<div className="slide-preview-icon" style={{color:"#"+t.accent}}><Icon strokeWidth={1.25}/><small>Ilustrasi konsep</small></div>:null}
  </div>
  <footer style={{color:"#"+t.accent}}><span>KendAI · Draf akademik</span><span>{index+1} / {total}</span></footer>
 </div>;
}
