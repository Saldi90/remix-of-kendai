import { getPptTheme,type PptThemeId } from "./agent-templates";
import type { SlideDraft } from "./powerpoint-export";
import { CHART_PALETTE, type SlideVisuals } from "./slide-visuals";
import { xml } from "./office-package";
// Isolated printable pages; user selects Save as PDF. No remote assets or untrusted HTML.
export function printSlideDeck(slides:SlideDraft[],theme:PptThemeId,visuals:SlideVisuals){
 const t=getPptTheme(theme),win=window.open("","_blank");
 if(!win)throw Error("Izinkan jendela cetak di browser.");
 const urls:string[]=[];
 const pages=slides.map((slide,i)=>{
  const v=visuals[i];let visual="";
  if(v?.kind==="image"){const url=URL.createObjectURL(new Blob([new Uint8Array(v.bytes)],{type:"image/png"}));urls.push(url);visual='<img src="'+xml(url)+'" alt=""><small>'+xml(v.caption)+'</small>';}
  else if(v?.kind==="diagram")visual=v.items.map(item=>'<div class="node">'+xml(item)+'</div>').join("");
  else if(v?.kind==="illustration")visual='<div class="concept">◆</div><small>Ilustrasi konsep: '+xml(v.subject)+'</small>';
  else if(v?.kind==="chart"){
    const max=Math.max(...v.rows.map(r=>r.value),1e-12),total=v.rows.reduce((a,r)=>a+r.value,0);
    if(v.chartType==="line"){const pts=v.rows.map((r,j)=>({x:30+j*240/(v.rows.length-1),y:140-r.value/max*110}));visual='<svg viewBox="0 0 300 165"><path d="M30 140 H270" stroke="currentColor"/><polyline fill="none" stroke="#'+t.accent+'" stroke-width="3" points="'+pts.map(p=>p.x+","+p.y).join(" ")+'"/>'+pts.map((p,j)=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="4" fill="#'+t.accent+'"/><text x="'+p.x+'" y="'+(p.y-7)+'" text-anchor="middle" font-size="10" fill="currentColor">'+v.rows[j].value+'</text><text x="'+p.x+'" y="156" font-size="8" text-anchor="middle" fill="currentColor">'+xml(v.rows[j].label.slice(0,14))+'</text>').join("")+'</svg>';}
    else if(v.chartType==="pie"){let angle=0;const stops=v.rows.map((r,j)=>{const a=angle;angle+=r.value/Math.max(total,1e-12)*360;return "#"+CHART_PALETTE[j]+" "+a+"deg "+angle+"deg";});visual='<div class="pie" style="background:conic-gradient('+stops.join(",")+')"></div>'+v.rows.map((r,j)=>'<small><span style="color:#'+CHART_PALETTE[j]+'">●</span> '+xml(r.label)+' '+(r.value/total*100).toFixed(1)+'%</small>').join("");}
    else visual=v.rows.map(r=>'<div class="bar"><span>'+xml(r.label)+'</span><i style="width:'+(r.value/max*100)+'%"></i><span>'+r.value+'</span></div>').join("");
    visual+='<small>'+xml(v.unit)+' · Sumber: '+xml(v.source)+'</small>';
  }
  return '<section><h1>'+xml(slide.title)+'</h1><div class="body'+(visual?' split':'')+'"><ul>'+slide.bullets.map(b=>'<li>'+xml(b)+'</li>').join("")+'</ul>'+(visual?'<aside>'+visual+'</aside>':'')+'</div><footer>KendAI · Draf akademik <span>'+(i+1)+' / '+slides.length+'</span></footer></section>';
 }).join("");
 const html='<!doctype html><html lang="id"><head><meta charset="utf-8"><title>KendAI Presentasi</title><style>@page{size:13.333in 7.5in;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif}section{width:13.333in;height:7.5in;padding:.55in;background:#'+t.bg+';color:#'+t.title+';position:relative;break-after:page;page-break-after:always;overflow:hidden;print-color-adjust:exact;-webkit-print-color-adjust:exact}section:last-child{break-after:auto;page-break-after:auto}h1{font-size:30pt;margin:0 0 .3in;border-bottom:3px solid #'+t.accent+';padding-bottom:.15in} .body{display:grid;grid-template-columns:1fr;gap:.4in;height:5in}.split{grid-template-columns:1fr 1fr}ul{margin:0;padding-left:.3in;color:#'+t.body+';font-size:18pt;line-height:1.4}li{margin-bottom:.18in;overflow-wrap:anywhere}aside{display:flex;flex-direction:column;justify-content:center;gap:.1in;overflow:hidden}img{width:100%;max-height:4in;object-fit:contain}small{font-size:10pt;overflow-wrap:anywhere} .bar{display:grid;grid-template-columns:1fr 2fr .6fr;gap:.1in;font-size:13pt;align-items:center}.bar i{height:.25in;background:#'+t.accent+'}.node{border:1px solid #'+t.accent+';padding:.1in;border-radius:.08in;font-size:14pt}.concept{font-size:100pt;text-align:center;color:#'+t.accent+'}.pie{width:2.6in;height:2.6in;border-radius:50%;margin:auto}svg{width:100%;max-height:4in}footer{position:absolute;bottom:.25in;left:.55in;right:.55in;color:#'+t.accent+';font-size:10pt;display:flex;justify-content:space-between}</style></head><body>'+pages+'</body></html>';
 win.document.open();win.document.write(html);win.document.close();win.opener=null;
 const cleanup=()=>{urls.forEach(URL.revokeObjectURL);};win.addEventListener("beforeunload",cleanup,{once:true});
 Promise.all(Array.from(win.document.images).map(img=>img.decode().catch(()=>{}))).then(()=>{win.focus();win.print();});
}
