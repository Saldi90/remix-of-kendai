export type ChartRow = { label:string; value:number };
export const CHART_TYPES = ["bar","line","pie"] as const;
export type ChartType = typeof CHART_TYPES[number];
export type SlideChart = { kind:"chart"; rows:ChartRow[]; source:string; unit:string; chartType?:ChartType };
export const CHART_PALETTE = ["2563EB","0D9488","D97706","9333EA","DB2777","64748B"];
export type SlideImage = { kind:"image"; bytes:Uint8Array; width:number; height:number; caption:string };
export const ILLUSTRATION_KINDS = ["education","research","data","technology","law","health","environment","general"] as const;
export type IllustrationKind = typeof ILLUSTRATION_KINDS[number];
export type VisualHint = "chart" | "diagram" | "none" | IllustrationKind;
export type SlideDiagram = { kind:"diagram"; items:string[] };
export type SlideIllustration = { kind:"illustration"; subject:IllustrationKind };
export type SlideVisual = SlideChart | SlideImage | SlideDiagram | SlideIllustration;
export type SlideVisuals = Record<number,SlideVisual>;
export function parseChartRows(input:string):ChartRow[] {
  const lines=input.trim().split(/\r?\n/).filter(line=>line.trim());
  if(lines.length<2||lines.length>6)throw Error("Masukkan 2–6 kategori, satu per baris.");
  const seen=new Set<string>();
  return lines.map(line=>{
    const separator=line.lastIndexOf(";");
    const label=line.slice(0,separator).trim(), raw=line.slice(separator+1).trim();
    if(separator<1||!label||label.length>35||seen.has(label)||! /^(?:0|[1-9]\d*)(?:[.,]\d+)?$/.test(raw))throw Error("Format: kategori;angka nonnegatif (contoh: 2024;15,5).");
    const value=Number(raw.replace(",","."));
    if(!Number.isFinite(value)||value>1e12)throw Error("Nilai terlalu besar atau tidak valid.");
    seen.add(label);return {label,value};
  });
}
export function validateVisual(v:SlideVisual) {
  if(v.kind==="chart") {
    if(!v.source.trim()||v.source.length>180||v.unit.length>30||v.rows.length<2||v.rows.length>6||new Set(v.rows.map(r=>r.label)).size!==v.rows.length||v.rows.some(r=>!r.label.trim()||r.label.length>35||!Number.isFinite(r.value)||r.value<0||r.value>1e12))throw Error("Data atau sumber grafik tidak valid.");
    if(v.chartType && !CHART_TYPES.includes(v.chartType))throw Error("Jenis grafik tidak valid.");
    if(v.chartType==="pie" && !v.rows.some(r=>r.value>0))throw Error("Pie chart membutuhkan total positif.");
  } else if(v.kind==="diagram") {
    if(v.items.length<2||v.items.length>5||v.items.some(item=>!item.trim()||item.length>140))throw Error("Diagram belum valid.");
  } else if(v.kind==="illustration") {
    if(!ILLUSTRATION_KINDS.includes(v.subject))throw Error("Ilustrasi belum valid.");
  } else {
    if(v.bytes.length<24||v.bytes.length>2_000_000||![137,80,78,71,13,10,26,10].every((b,i)=>v.bytes[i]===b)||!Number.isInteger(v.width)||!Number.isInteger(v.height)||v.width<1||v.height<1||v.width>1600||v.height>1600||v.caption.length>180)throw Error("Gambar PNG belum valid.");
    const header=new DataView(v.bytes.buffer,v.bytes.byteOffset,v.bytes.byteLength);
    if(header.getUint32(16)!==v.width||header.getUint32(20)!==v.height)throw Error("Ukuran gambar tidak cocok.");
  }
}
export async function readSlideImage(file:File):Promise<SlideImage> {
  if(!["image/png","image/jpeg"].includes(file.type)||file.size<1||file.size>5_000_000)throw Error("Pilih PNG atau JPG maksimal 5 MB.");
  const bitmap=await createImageBitmap(file);
  try {
    if(bitmap.width*bitmap.height>40_000_000)throw Error("Resolusi gambar terlalu besar.");
    const ratio=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
    const context=canvas.getContext("2d");if(!context)throw Error("Browser tidak mendukung gambar.");
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Gambar gagal dibaca.")),"image/png"));
    const v:SlideImage={kind:"image",bytes:new Uint8Array(await blob.arrayBuffer()),width:canvas.width,height:canvas.height,caption:file.name.slice(0,180)};
    validateVisual(v);return v;
  } finally {bitmap.close();}
}
