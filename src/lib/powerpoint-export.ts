import { zip, xml, declaration as d } from "./office-package";
import { getPptTheme, type PptThemeId } from "./agent-templates";
import { CHART_PALETTE, validateVisual, type SlideVisual, type SlideVisuals, type VisualHint } from "./slide-visuals";
import { parseVisualHint } from "./auto-slide-visuals";

export type SlideDraft = { title:string; bullets:string[]; visualHint?:VisualHint };
export function extractSlides(markdown:string): SlideDraft[] {
  if (markdown.length > 120000) return [];
  const result: SlideDraft[] = [];
  let current: SlideDraft | undefined;
  let inStoryboard=false;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^##\s+Storyboard slide\s*$/i.test(line.trim())) { inStoryboard=true; continue; }
    if (/^##\s+/.test(line.trim())) { inStoryboard=false; current=undefined; }
    if (!inStoryboard) continue;
    const heading=/^###\s+Slide\s+\d{1,2}\s*[:.\-–]\s*(.+)$/i.exec(line.trim());
    if (heading) {
      current={title:heading[1].replace(/\*\*/g,"").trim().slice(0,100),bullets:[]};
      if(result.length>=12)break;
      result.push(current); continue;
    }
    const hint=/^Visual:\s*(\w+)\s*$/i.exec(line.trim());
    if(current && hint){const value=parseVisualHint(hint[1]);if(value)current.visualHint=value;continue;}
    const bullet=/^\s*[-*]\s+(.+)$/.exec(line);
    if(current && bullet && current.bullets.length<5) {
      const value=bullet[1].replace(/\*\*/g,"").trim().slice(0,140);
      if(value)current.bullets.push(value);
    }
  }
  return result.filter(slide=>slide.title && slide.bullets.length);
}
const p="http://schemas.openxmlformats.org/presentationml/2006/main";
const a="http://schemas.openxmlformats.org/drawingml/2006/main";
const r="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const ns=' xmlns:p="'+p+'" xmlns:a="'+a+'" xmlns:r="'+r+'"';
const relNs="http://schemas.openxmlformats.org/package/2006/relationships";
const rel=(items:[string,string,string][])=>d+'<Relationships xmlns="'+relNs+'">'+items.map(([id,type,target])=>'<Relationship Id="'+id+'" Type="'+r+'/'+type+'" Target="'+target+'"/>').join("")+'</Relationships>';
const group='<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const clr='<p:clrMap accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" bg1="lt1" bg2="lt2" folHlink="folHlink" hlink="hlink" tx1="dk1" tx2="dk2"/>';
const override='<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>';
function box(id:number,x:number,y:number,w:number,h:number,lines:string[],size:number,color:string,bold=false) {
  const paragraphs=lines.map(text=>'<a:p><a:pPr/><a:r><a:rPr lang="id-ID" sz="'+size+'" b="'+(bold?1:0)+'"><a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill><a:latin typeface="Arial"/></a:rPr><a:t>'+xml(text)+'</a:t></a:r><a:endParaRPr lang="id-ID" sz="'+size+'"/></a:p>').join("");
  return '<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="Text '+id+'"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="'+x+'" y="'+y+'"/><a:ext cx="'+w+'" cy="'+h+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0"><a:normAutofit/></a:bodyPr><a:lstStyle/>'+paragraphs+'</p:txBody></p:sp>';
}
function solidRect(id:number,x:number,y:number,w:number,h:number,color:string) {
  return '<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="Accent"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="'+x+'" y="'+y+'"/><a:ext cx="'+w+'" cy="'+h+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>';
}
function picture(v:Extract<SlideVisual,{kind:"image"}>) {
  const scale=Math.min(5200000/v.width,3900000/v.height), w=Math.round(v.width*scale),h=Math.round(v.height*scale);
  const x=6500000+Math.round((5200000-w)/2), y=1650000+Math.round((3900000-h)/2);
  return '<p:pic><p:nvPicPr><p:cNvPr id="7" name="Uploaded image"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="'+x+'" y="'+y+'"/><a:ext cx="'+w+'" cy="'+h+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>';
}
function lineSegment(id:number,x1:number,y1:number,x2:number,y2:number,color:string) {
  const x=Math.min(x1,x2),y=Math.min(y1,y2),w=Math.max(1,Math.abs(x2-x1)),h=Math.max(1,Math.abs(y2-y1));
  return '<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="'+id+'" name="Data line"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr><a:xfrm'+(y2<y1?' flipV="1"':'')+'><a:off x="'+x+'" y="'+y+'"/><a:ext cx="'+w+'" cy="'+h+'"/></a:xfrm><a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="32000"><a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill></a:ln></p:spPr></p:cxnSp>';
}
function advancedChart(v:Extract<SlideVisual,{kind:"chart"}>,t:ReturnType<typeof getPptTheme>) {
  const source=box(50,6400000,5750000,5400000,500000,["Sumber: "+v.source],1050,t.body);
  const heading=box(7,6400000,1550000,5350000,350000,[v.unit||"Nilai"],1400,t.title,true);
  if(v.chartType==="line"){
    const max=Math.max(...v.rows.map(r=>r.value),1e-12),points=v.rows.map((r,i)=>({x:Math.round(6950000+i*4300000/(v.rows.length-1)),y:Math.round(4950000-r.value/max*2450000)}));
    return heading+lineSegment(8,6900000,4950000,11400000,4950000,t.body)+points.slice(1).map((p,i)=>lineSegment(10+i,points[i].x,points[i].y,p.x,p.y,t.accent)).join("")+points.map((p,i)=>shape(20+i,"ellipse",p.x-65000,p.y-65000,130000,130000,t.accent)+box(30+i,p.x-350000,Math.max(1950000,p.y-350000),700000,280000,[String(v.rows[i].value)],1000,t.title,true)+box(40+i,p.x-350000,5050000,700000,450000,[v.rows[i].label],950,t.body)).join("")+source;
  }
  const sum=v.rows.reduce((s,r)=>s+r.value,0);let angle=0;
  const cx=8020000,cy=3650000,radius=1450000;
  // Editable freeform sectors. Exact proportions are calculated from supplied values.
  const sectors=v.rows.map((row,i)=>{
    const span=row.value/sum*Math.PI*2,start=angle;angle+=span;if(span<=0)return "";
    if(span>=Math.PI*2-1e-9)return shape(10+i,"ellipse",cx-radius,cy-radius,2*radius,2*radius,CHART_PALETTE[i]);
    const n=Math.max(2,Math.ceil(span/(Math.PI/36))),point=(a:number)=>[Math.round(radius+radius*Math.cos(a)),Math.round(radius+radius*Math.sin(a))];
    const coords=Array.from({length:n+1},(_,j)=>point(start+span*j/n-Math.PI/2));
    return '<p:sp><p:nvSpPr><p:cNvPr id="'+(10+i)+'" name="Pie sector"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="'+(cx-radius)+'" y="'+(cy-radius)+'"/><a:ext cx="'+(2*radius)+'" cy="'+(2*radius)+'"/></a:xfrm><a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/><a:pathLst><a:path w="'+(2*radius)+'" h="'+(2*radius)+'"><a:moveTo><a:pt x="'+radius+'" y="'+radius+'"/></a:moveTo>'+coords.map(([x,y])=>'<a:lnTo><a:pt x="'+x+'" y="'+y+'"/></a:lnTo>').join("")+'<a:close/></a:path></a:pathLst></a:custGeom><a:solidFill><a:srgbClr val="'+CHART_PALETTE[i]+'"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>';
  }).join("");
  return heading+sectors+v.rows.map((row,i)=>solidRect(20+i,9700000,2250000+i*485000,160000,160000,CHART_PALETTE[i])+box(30+i,9950000,2180000+i*485000,1850000,450000,[row.label+" · "+(row.value/sum*100).toFixed(1)+"%"],1000,t.body)).join("")+source;
}
function chartShapes(v:Extract<SlideVisual,{kind:"chart"}>,t:ReturnType<typeof getPptTheme>) {
  if(v.chartType==="line"||v.chartType==="pie")return advancedChart(v,t);
  const maximum=Math.max(...v.rows.map(row=>row.value),1e-12),step=Math.min(650000,3800000/v.rows.length);
  return box(7,6400000,1550000,5350000,350000,[v.unit || "Nilai"],1400,t.title,true)+v.rows.map((row,i)=>{
    const y=Math.round(2100000+i*step),w=Math.round(row.value/maximum*3000000),id=10+i*3;
    return box(id,6400000,y,1550000,Math.round(step),[row.label],1200,t.body)+
      (w>0?solidRect(id+1,8050000,y+50000,w,Math.round(step*0.56),t.accent):"")+
      box(id+2,11100000,y,750000,Math.round(step),[String(row.value)],1200,t.title,true);
  }).join("")+box(50,6400000,5750000,5400000,500000,["Sumber: "+v.source],1050,t.body);
}
function shape(id:number,geom:"ellipse"|"roundRect"|"rect"|"diamond"|"triangle"|"rightArrow",x:number,y:number,w:number,h:number,color:string) {
  return '<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="Concept illustration"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="'+x+'" y="'+y+'"/><a:ext cx="'+w+'" cy="'+h+'"/></a:xfrm><a:prstGeom prst="'+geom+'"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>';
}
function illustration(v:Extract<SlideVisual,{kind:"illustration"}>,t:ReturnType<typeof getPptTheme>) {
  let id=20;const q=(geom:Parameters<typeof shape>[1],x:number,y:number,w:number,h:number,c=t.accent)=>shape(id++,geom,x,y,w,h,c);
  const x=6500000,y=1600000;
  const bg=t.bg==="FFFFFF"||t.bg==="F8FAFC"||t.bg==="F5F3FF"?"E2E8F0":"20324E";
  const base=q("roundRect",x,y,5250000,4300000,bg);
  let art="";
  if(v.subject==="education"){
    art=q("roundRect",x+750000,y+1100000,1700000,2200000)+q("roundRect",x+2500000,y+1100000,1700000,2200000,t.body)+q("rect",x+2450000,y+1200000,100000,2000000,bg);
    for(let i=0;i<3;i++)art+=q("rect",x+1050000,y+1500000+i*430000,1100000,85000,bg)+q("rect",x+2800000,y+1500000+i*430000,1100000,85000,bg);
  }else if(v.subject==="technology"){
    art=q("roundRect",x+1350000,y+700000,2550000,2850000)+q("roundRect",x+1650000,y+1000000,1950000,2250000,bg);
    for(let i=0;i<5;i++)art+=q("rect",x+1550000+i*450000,y+450000,130000,300000)+q("rect",x+1550000+i*450000,y+3500000,130000,300000);
    art+=q("ellipse",x+2220000,y+1450000,850000,850000,t.body);
  }else if(v.subject==="law"){
    art=q("rect",x+2470000,y+850000,230000,2450000)+q("rect",x+850000,y+1300000,3450000,180000)+q("triangle",x+650000,y+1500000,1550000,1450000,t.body)+q("triangle",x+3050000,y+1500000,1550000,1450000,t.body)+q("roundRect",x+1700000,y+3250000,1800000,300000);
  }else if(v.subject==="health"){
    art=q("roundRect",x+1050000,y+700000,3100000,3000000,t.body)+q("rect",x+2260000,y+1050000,720000,2300000)+q("rect",x+1480000,y+1830000,2280000,740000);
  }else if(v.subject==="environment"){
    art=q("rect",x+2530000,y+1900000,220000,1500000,t.body)+q("ellipse",x+900000,y+750000,1800000,1800000)+q("ellipse",x+2600000,y+750000,1800000,1800000)+q("roundRect",x+1350000,y+3350000,2550000,250000,t.body);
  }else if(v.subject==="research"){
    art=q("ellipse",x+1000000,y+650000,2700000,2700000)+q("ellipse",x+1350000,y+1000000,2000000,2000000,bg)+q("roundRect",x+3400000,y+2800000,650000,1050000,t.body);
  }else if(v.subject==="data"){
    // Qualitative icon, deliberately not a chart with implied measurements.
    art=q("roundRect",x+650000,y+800000,3950000,2750000,t.body);
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)art+=q("rect",x+1000000+j*1150000,y+1130000+i*710000,900000,500000,i===0?t.accent:bg);
  }else{
    art=q("ellipse",x+1750000,y+550000,1750000,1750000)+q("diamond",x+750000,y+2550000,1250000,1250000,t.body)+q("diamond",x+3250000,y+2550000,1250000,1250000,t.body)+q("rect",x+2500000,y+2150000,210000,1050000);
  }
  return base+art+box(95,x+230000,y+3850000,4750000,260000,["Ilustrasi konsep · bukan data"],1000,t.body);
}
function diagram(v:Extract<SlideVisual,{kind:"diagram"}>,t:ReturnType<typeof getPptTheme>) {
  const x=6500000,y=1630000,h=Math.floor(4200000/v.items.length);
  const bg=t.bg==="FFFFFF"||t.bg==="F8FAFC"||t.bg==="F5F3FF"?"E2E8F0":"20324E";
  return v.items.map((item,i)=>{
    const top=y+i*h,id=20+i*3;
    return shape(id,"roundRect",x,top,5200000,h-90000,bg)+shape(id+1,"ellipse",x+180000,top+130000,240000,240000,t.accent)+box(id+2,x+600000,top+95000,4400000,h-190000,[item],1450,t.title);
  }).join("");
}
export type SlideTransition="none"|"fade"|"push"|"wipe";
export type SlideMotion={transition?:SlideTransition;animateContent?:boolean};
function motionXml(m:SlideMotion){
 const effect=m.transition==="fade"?'<p:fade/>':m.transition==="push"?'<p:push dir="l"/>':m.transition==="wipe"?'<p:wipe dir="l"/>':"";
 const transition=effect?'<p:transition spd="med" advClick="1">'+effect+'</p:transition>':"";
 // A native entrance effect targeting the editable body text shape (id 3).
 const timing=m.animateContent?'<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst><p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="4" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" nodeType="withEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="5" dur="500"/><p:tgtEl><p:spTgt spid="3"/></p:tgtEl></p:cBhvr></p:animEffect></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>':"";
 return transition+timing;
}
function slideXml(s:SlideDraft,index:number,total:number,themeId:PptThemeId,visual:SlideVisual|undefined,motion:SlideMotion) {
  const t=getPptTheme(themeId);
  const accent=t.layout==="top"?solidRect(6,0,0,12192000,120000,t.accent):t.layout==="stripe"?solidRect(6,240000,380000,95000,950000,t.accent):solidRect(6,640000,1400000,10900000,35000,t.accent);
  const visualShapes=visual?.kind==="image"?picture(visual)+box(8,6400000,5700000,5400000,500000,[visual.caption],1050,t.body):visual?.kind==="chart"?chartShapes(visual,t):visual?.kind==="diagram"?diagram(visual,t):visual?.kind==="illustration"?illustration(visual,t):"";
  const titleY=index===0 && visual?.kind==="illustration"?700000:410000;
  const titleSize=index===0?3500:3000;
  const content=accent+box(2,640000,titleY,11000000,950000,[s.title],titleSize,t.title,true)+box(3,660000,index===0?1800000:1520000,visual?5500000:10900000,4400000,s.bullets.map(b=>"• "+b),visual?1850:2100,t.body)+visualShapes+box(4,660000,6350000,9500000,300000,["KendAI  |  Draf akademik — tinjau sumber"],1100,t.accent)+box(5,11000000,6350000,650000,300000,[String(index+1)+" / "+total],1100,t.accent);
  return d+'<p:sld'+ns+'><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="'+t.bg+'"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>'+group+content+'</p:spTree></p:cSld>'+override+motionXml(motion)+'</p:sld>';
}
const colors=[["dk1","000000"],["lt1","FFFFFF"],["dk2","0B1425"],["lt2","E2E8F0"],["accent1","22D3EE"],["accent2","818CF8"],["accent3","34D399"],["accent4","FBBF24"],["accent5","A78BFA"],["accent6","60A5FA"],["hlink","2563EB"],["folHlink","7C3AED"]];
const solid='<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
const font=(name:string)=>'<a:'+name+'><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:'+name+'>';
const theme=d+'<a:theme xmlns:a="'+a+'" name="KendAI"><a:themeElements><a:clrScheme name="KendAI">'+colors.map(([key,val])=>'<a:'+key+'><a:srgbClr val="'+val+'"/></a:'+key+'>').join("")+'</a:clrScheme><a:fontScheme name="Arial">'+font("majorFont")+font("minorFont")+'</a:fontScheme><a:fmtScheme name="KendAI"><a:fillStyleLst>'+solid.repeat(3)+'</a:fillStyleLst><a:lnStyleLst>'+[9525,25400,38100].map(w=>'<a:ln w="'+w+'">'+solid+'<a:prstDash val="solid"/></a:ln>').join("")+'</a:lnStyleLst><a:effectStyleLst>'+'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)+'</a:effectStyleLst><a:bgFillStyleLst>'+solid.repeat(3)+'</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>';
export function buildPowerPoint(slides:SlideDraft[],themeId:PptThemeId="kendai",visuals:SlideVisuals={},motion:SlideMotion={}):Uint8Array<ArrayBuffer> {
  if(!Array.isArray(slides)||slides.length<1||slides.length>12||slides.some(s=>!s.title.trim()||s.title.length>100||!s.bullets.length||s.bullets.length>5||s.bullets.some(b=>!b.trim()||b.length>140)))throw Error("Struktur slide belum valid.");
  for(const [key,v] of Object.entries(visuals)){if(!/^\d+$/.test(key)||Number(key)>=slides.length)throw Error("Slide visual tidak valid.");validateVisual(v);}
  const parts:{name:string;text:string|Uint8Array}[]=[];
  const put=(name:string,text:string|Uint8Array)=>parts.push({name,text});
  const overrides=[["/ppt/presentation.xml","presentation.main"],["/ppt/slideMasters/slideMaster1.xml","slideMaster"],["/ppt/slideLayouts/slideLayout1.xml","slideLayout"],...slides.map((_,i)=>["/ppt/slides/slide"+(i+1)+".xml","slide"])];
  put("[Content_Types].xml",d+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>'+overrides.map(([name,type])=>'<Override PartName="'+name+'" ContentType="application/vnd.openxmlformats-officedocument.presentationml.'+type+'+xml"/>').join("")+'</Types>');
  put("_rels/.rels",rel([["rId1","officeDocument","ppt/presentation.xml"]]));
  put("ppt/presentation.xml",d+'<p:presentation'+ns+'><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>'+slides.map((_,i)=>'<p:sldId id="'+(256+i)+'" r:id="rId'+(i+2)+'"/>').join("")+'</p:sldIdLst><p:sldSz cx="12192000" cy="6858000" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>');
  put("ppt/_rels/presentation.xml.rels",rel([["rId1","slideMaster","slideMasters/slideMaster1.xml"],...slides.map((_,i):[string,string,string]=>["rId"+(i+2),"slide","slides/slide"+(i+1)+".xml"])]));
  put("ppt/slideMasters/slideMaster1.xml",d+'<p:sldMaster'+ns+'><p:cSld><p:spTree>'+group+'</p:spTree></p:cSld>'+clr+'<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>');
  put("ppt/slideMasters/_rels/slideMaster1.xml.rels",rel([["rId1","slideLayout","../slideLayouts/slideLayout1.xml"],["rId2","theme","../theme/theme1.xml"]]));
  put("ppt/slideLayouts/slideLayout1.xml",d+'<p:sldLayout'+ns+' type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>'+group+'</p:spTree></p:cSld>'+override+'</p:sldLayout>');
  put("ppt/slideLayouts/_rels/slideLayout1.xml.rels",rel([["rId1","slideMaster","../slideMasters/slideMaster1.xml"]]));
  put("ppt/theme/theme1.xml",theme);
  slides.forEach((s,i)=>{
    const visual=visuals[i], relations:[string,string,string][]=[["rId1","slideLayout","../slideLayouts/slideLayout1.xml"]];
    if(visual?.kind==="image"){const name="image"+(i+1)+".png";put("ppt/media/"+name,visual.bytes);relations.push(["rId2","image","../media/"+name]);}
    put("ppt/slides/slide"+(i+1)+".xml",slideXml(s,i,slides.length,themeId,visual,motion));
    put("ppt/slides/_rels/slide"+(i+1)+".xml.rels",rel(relations));
  });
  return zip(parts);
}
export function downloadPowerPoint(slides:SlideDraft[],themeId:PptThemeId="kendai",visuals:SlideVisuals={},motion:SlideMotion={}) {
  const bytes=buildPowerPoint(slides,themeId,visuals,motion);
  const url=URL.createObjectURL(new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.presentationml.presentation"}));
  const link=document.createElement("a");link.href=url;link.download="kendai-presentasi.pptx";
  try { link.click(); } finally {setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
