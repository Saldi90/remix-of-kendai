import { useEffect,useState } from "react";
import { getPptTheme, type PptThemeId } from "@/lib/agent-templates";
import type { SlideDraft } from "@/lib/powerpoint-export";
import { CHART_PALETTE, type SlideVisual } from "@/lib/slide-visuals";
import { BookOpen, Search, Cpu, Scale, HeartPulse, Leaf, Grid3X3, Shapes } from "lucide-react";
const ICONS={education:BookOpen,research:Search,technology:Cpu,law:Scale,health:HeartPulse,environment:Leaf,data:Grid3X3,general:Shapes};
function PreviewImage({visual}:{visual:Extract<SlideVisual,{kind:"image"}>}) {
  const [url,setUrl]=useState("");
  useEffect(()=>{const next=URL.createObjectURL(new Blob([new Uint8Array(visual.bytes)],{type:"image/png"}));setUrl(next);return()=>URL.revokeObjectURL(next);},[visual.bytes]);
  return <div className="slide-preview-image">{url&&<img src={url} alt={visual.caption||"Visual slide"}/>}<small>{visual.caption}</small></div>;
}
function ChartPreview({visual,accent}:{visual:Extract<SlideVisual,{kind:"chart"}>;accent:string}){
 const max=Math.max(...visual.rows.map(r=>r.value),1e-12);
 const total=visual.rows.reduce((a,r)=>a+r.value,0);
 const points=visual.rows.map((r,i)=>({x:20+i*160/(visual.rows.length-1),y:95-r.value/max*75}));
 let angle=0;
 const colors=visual.rows.map((r,i)=>{const start=angle;angle+=r.value/Math.max(total,1e-12)*360;return "#"+CHART_PALETTE[i]+" "+start+"deg "+angle+"deg";});
 return <div className="slide-preview-chart"><strong>{visual.unit||"Nilai"}</strong>
 {visual.chartType==="pie"?<><div style={{width:"50%",aspectRatio:"1",borderRadius:"50%",margin:"auto",background:"conic-gradient("+colors.join(",")+")"}}/>{visual.rows.map((r,i)=><div key={r.label} style={{fontSize:"0.85em"}}><span style={{color:"#"+CHART_PALETTE[i]}}>● </span>{r.label} · {(r.value/Math.max(total,1e-12)*100).toFixed(1)}%</div>)}</>:visual.chartType==="line"?<svg viewBox="0 0 200 115" className="w-full min-h-0"><path d="M20 95 H180" stroke="currentColor" opacity=".5"/><polyline points={points.map(p=>p.x+","+p.y).join(" ")} fill="none" stroke={accent} strokeWidth="2"/>{points.map((p,i)=><g key={i}><circle cx={p.x} cy={p.y} r="3" fill={accent}/><text x={p.x} y={p.y-6} textAnchor="middle" fill="currentColor" fontSize="7">{visual.rows[i].value}</text><text x={p.x} y="106" textAnchor="middle" fill="currentColor" fontSize="6">{visual.rows[i].label.slice(0,12)}</text></g>)}</svg>:visual.rows.map(row=><div key={row.label} className="slide-preview-chart-row"><span>{row.label}</span><div><i style={{width:100*row.value/max+"%",background:accent}}/></div><span>{row.value}</span></div>)}
 <small>Sumber: {visual.source}</small></div>;
}
export function SlidePreview({slide,visual,theme,index,total}:{slide:SlideDraft;visual?:SlideVisual;theme:PptThemeId;index:number;total:number}) {
 const t=getPptTheme(theme);
 const Icon=visual?.kind==="illustration"?ICONS[visual.subject]:null;
 return <div className="slide-editor-preview" style={{background:"#"+t.bg,color:"#"+t.title,borderColor:"#"+t.accent}} data-layout={t.layout}>
  <div className="slide-preview-rule" style={{background:"#"+t.accent}}/>
  <h3>{slide.title||"Judul slide"}</h3>
  <div className={"slide-preview-content"+(visual?" has-visual":"")}>
    <ul style={{color:"#"+t.body}}>{slide.bullets.map((b,i)=><li key={i}>{b}</li>)}</ul>
    {visual?.kind==="chart"?<ChartPreview visual={visual} accent={"#"+t.accent}/>:visual?.kind==="diagram"?<div className="slide-preview-diagram">{visual.items.map((item,i)=><span key={i} style={{borderColor:"#"+t.accent}}>{item}</span>)}</div>:visual?.kind==="image"?<PreviewImage visual={visual}/>:Icon?<div className="slide-preview-icon" style={{color:"#"+t.accent}}><Icon strokeWidth={1.25}/><small>Ilustrasi konsep</small></div>:null}
  </div>
  <footer style={{color:"#"+t.accent}}><span>KendAI · Draf akademik</span><span>{index+1} / {total}</span></footer>
 </div>;
}
