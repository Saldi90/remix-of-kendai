import { getPptTheme,type PptThemeId } from "./agent-templates";
import { xml } from "./office-package";
export type VisualDraft={title:string;subtitle:string;blocks:{heading:string;body:string}[];source:string};
export const EMPTY_VISUAL:VisualDraft={title:"Judul poster",subtitle:"Subjudul atau tujuan",blocks:[{heading:"Konsep utama",body:"Tuliskan pesan utama Anda."},{heading:"Informasi penting",body:"Tambahkan penjelasan singkat."}],source:""};
export function parseVisualDraft(markdown:string):VisualDraft|null{
 const section=markdown.split(/\r?\n/);const start=section.findIndex(l=>/^##\s+Naskah dan struktur\s*$/i.test(l.trim()));if(start<0)return null;
 const result:VisualDraft={title:"",subtitle:"",blocks:[],source:""};let current:VisualDraft["blocks"][number]|undefined;
 for(const raw of section.slice(start+1)){const line=raw.trim().replace(/\*\*/g,"");if(/^##\s/.test(line))break;if(!line)continue;
  const title=/^Judul:\s*(.+)$/i.exec(line),subtitle=/^Subjudul:\s*(.+)$/i.exec(line),source=/^Sumber:\s*(.+)$/i.exec(line),heading=/^###\s+(.+)$/.exec(line);
  if(title){result.title=title[1].slice(0,80);continue;}if(subtitle){result.subtitle=subtitle[1].slice(0,100);continue;}if(source){result.source=source[1].slice(0,140);current=undefined;continue;}
  if(heading){if(result.blocks.length>=4)break;current={heading:heading[1].slice(0,45),body:""};result.blocks.push(current);continue;}if(current)current.body=(current.body+" "+line).trim().slice(0,150);
 }
 return result.title&&result.blocks.length>=2&&result.blocks.every(b=>b.body)?result:null;
}
function lines(text:string,max:number){const result:string[]=[];let line="";for(const word of text.trim().split(/\s+/)){if(!word)continue;if(line&&line.length+1+word.length>max){result.push(line);line="";}for(let i=0;i<word.length;i+=max){const part=word.slice(i,i+max);if(i+max<word.length)result.push(part);else line+=(line?" ":"")+part;}}if(line)result.push(line);return result;}
export function visualSvg(d:VisualDraft,theme:PptThemeId,layout:"poster"|"infographic"){
 if(!d.title.trim()||d.title.length>80||d.subtitle.length>100||d.source.length>140||d.blocks.length<2||d.blocks.length>4||d.blocks.some(b=>!b.heading.trim()||!b.body.trim()||b.heading.length>45||b.body.length>150))throw Error("Lengkapi judul dan 2–4 blok sesuai batas karakter.");
 const t=getPptTheme(theme),w=1080,h=layout==="poster"?1440:1920;const color=(v:string)=>"#"+v;
 const text=(s:string,x:number,y:number,size:number,max:number,fill:string,weight=400)=>'<text x="'+x+'" y="'+y+'" font-family="Arial,sans-serif" font-size="'+size+'" font-weight="'+weight+'" fill="'+fill+'">'+lines(s,max).map((line,i)=>'<tspan x="'+x+'" dy="'+(i?size*1.25:0)+'">'+xml(line)+'</tspan>').join("")+'</text>';
 const header=text(d.title,76,135,53,30,color(t.title),700)+text(d.subtitle,76,365,28,48,color(t.body));
 const start=470,slot=(h-start-135)/d.blocks.length;
 const blocks=d.blocks.map((b,i)=>{const y=start+i*slot;return '<rect x="70" y="'+y+'" width="940" height="'+(slot-18)+'" rx="20" fill="'+color(t.accent)+'" fill-opacity=".09" stroke="'+color(t.accent)+'" stroke-opacity=".35"/><circle cx="112" cy="'+(y+42)+'" r="18" fill="'+color(t.accent)+'"/>'+text(String(i+1),105,y+49,19,2,color(t.bg),700)+text(b.heading,150,y+43,28,50,color(t.title),700)+text(b.body,150,y+82,24,60,color(t.body));}).join("");
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><rect width="100%" height="100%" fill="'+color(t.bg)+'"/><rect width="1080" height="18" fill="'+color(t.accent)+'"/><circle cx="960" cy="95" r="70" fill="'+color(t.accent)+'" fill-opacity=".13"/>'+header+blocks+text(d.source?"Sumber: "+d.source:"Sumber belum diberikan",76,h-93,20,85,color(t.body))+text("KendAI · Draf visual",76,h-28,19,80,color(t.accent),700)+'</svg>';
}
