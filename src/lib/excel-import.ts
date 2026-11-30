import type { Dataset } from "./data-analysis";
const MAX_ZIP=5_000_000,MAX_XML=8_000_000;
const NS="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG="http://schemas.openxmlformats.org/package/2006/relationships";
type Entry={offset:number;compressed:number;size:number;method:number;crc:number;flags:number};
function crc32(bytes:Uint8Array){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function unzipIndex(bytes:Uint8Array){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=(i:number)=>view.getUint16(i,true),u32=(i:number)=>view.getUint32(i,true);
 if(bytes.length<22||bytes.length>MAX_ZIP)throw Error("XLSX maksimal 5 MB.");
 let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){if(u32(i)===0x06054b50&&i+22+u16(i+20)===bytes.length){end=i;break;}}
 if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))throw Error("Arsip XLSX tidak didukung.");
 const count=u16(end+10),start=u32(end+16),size=u32(end+12);
 if(count>512||start+size!==end)throw Error("Struktur arsip terlalu besar atau tidak valid.");
 const entries=new Map<string,Entry>(),decoder=new TextDecoder("utf-8",{fatal:true});let offset=start;
 for(let i=0;i<count;i++){
  if(offset+46>end||u32(offset)!==0x02014b50)throw Error("Direktori XLSX tidak valid.");
  const flags=u16(offset+8),method=u16(offset+10),crc=u32(offset+16),compressed=u32(offset+20),uncompressed=u32(offset+24),nameLen=u16(offset+28),extra=u16(offset+30),comment=u16(offset+32),local=u32(offset+42),next=offset+46+nameLen+extra+comment;
  if(next>end||!nameLen||flags&1||u16(offset+34)!==0)throw Error("Arsip XLSX terenkripsi atau rusak.");
  const name=decoder.decode(bytes.subarray(offset+46,offset+46+nameLen));
  if(name.includes("\\")||name.startsWith("/")||name.split("/").includes("..")||entries.has(name))throw Error("Nama bagian XLSX tidak aman.");
  if(local+30>start||u32(local)!==0x04034b50||u16(local+8)!==method||u16(local+6)&1)throw Error("Header XLSX tidak valid.");
  const payload=local+30+u16(local+26)+u16(local+28);
  if(payload+compressed>start||decoder.decode(bytes.subarray(local+30,local+30+u16(local+26)))!==name)throw Error("Bagian XLSX rusak.");
  entries.set(name,{offset:payload,compressed,size:uncompressed,method,crc,flags});offset=next;
 }
 if(offset!==end)throw Error("Direktori XLSX tidak konsisten.");
 let budget=24_000_000;
 const cache=new Map<string,Document>();
 async function read(name:string,optional=false):Promise<Document|null>{
  const cached=cache.get(name);if(cached)return cached;
  const entry=entries.get(name);if(!entry){if(optional)return null;throw Error("Bagian workbook tidak ditemukan.");}
  if(entry.size>MAX_XML||entry.size>budget||![0,8].includes(entry.method))throw Error("Ukuran atau kompresi bagian XLSX tidak didukung.");
  budget-=entry.size;
  const source=bytes.slice(entry.offset,entry.offset+entry.compressed);
  let raw:Uint8Array;
  if(entry.method===0){raw=source;}else{
   if(typeof DecompressionStream==="undefined")throw Error("Browser belum mendukung XLSX terkompresi; gunakan CSV.");
   const reader=new Blob([source]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
   raw=new Uint8Array(entry.size);let pos=0;
   try{while(true){const chunk=await reader.read();if(chunk.done)break;if(pos+chunk.value.length>raw.length)throw Error("Ukuran bagian XLSX melebihi batas.");raw.set(chunk.value,pos);pos+=chunk.value.length;}if(pos!==raw.length)throw Error("Ukuran bagian XLSX tidak cocok.");}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  }
  if(raw.length!==entry.size||crc32(raw)!==entry.crc)throw Error("Checksum XLSX tidak cocok.");
  const text=decoder.decode(raw);if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error("Deklarasi XML tidak didukung.");
  const doc=new DOMParser().parseFromString(text,"application/xml");if(doc.getElementsByTagNameNS("*","parsererror").length)throw Error("XML workbook rusak.");
  // Cache only small workbook metadata, not individual worksheet XML.
  if(!name.startsWith("xl/worksheets/"))cache.set(name,doc);
  return doc;
 }
 return {read,entries};
}
const elements=(node:Document|Element,ns:string,name:string)=>Array.from(node.getElementsByTagNameNS(ns,name));
const direct=(node:Element,name:string)=>Array.from(node.children).find(e=>e.localName===name&&e.namespaceURI===NS);
function worksheetPath(target:string){
 const path=target.startsWith("/")?target.slice(1):"xl/"+target;
 if(!/^xl\/worksheets\/[A-Za-z0-9_.-]+\.xml$/.test(path)||path.includes(".."))throw Error("Relasi worksheet tidak didukung.");
 return path;
}
function cellColumn(address:string){
 const m=/^([A-Z]{1,3})([1-9]\d*)$/.exec(address);if(!m)throw Error("Alamat sel tidak valid.");
 let n=0;for(const c of m[1])n=n*26+c.charCodeAt(0)-64;
 return {col:n-1,row:Number(m[2])};
}
export type ExcelSheet={name:string;path:string};
export type ExcelWorkbook={sheets:ExcelSheet[];readSheet:(index:number)=>Promise<{data:Dataset;formulas:number;errors:number}>};
export async function openExcel(file:File):Promise<ExcelWorkbook>{
 if(!/\.xlsx$/i.test(file.name)||file.size>MAX_ZIP)throw Error("Pilih file XLSX maksimal 5 MB.");
 const {read,entries}=unzipIndex(new Uint8Array(await file.arrayBuffer()));
 if([...entries.keys()].some(name=>/vbaProject|\.bin$/i.test(name)))throw Error("Workbook dengan macro atau bagian biner tidak didukung.");
 const wb=await read("xl/workbook.xml"),rels=await read("xl/_rels/workbook.xml.rels");
 if(!wb||!rels)throw Error("Workbook tidak valid.");
 const targets=new Map(elements(rels,PKG,"Relationship").filter(e=>e.getAttribute("Type")===REL+"/worksheet"&&e.getAttribute("TargetMode")!=="External").map(e=>[e.getAttribute("Id"),e.getAttribute("Target")]));
 const sheets:ExcelSheet[]=[];
 for(const s of elements(wb,NS,"sheet")){
  if(s.getAttribute("state")==="hidden"||s.getAttribute("state")==="veryHidden")continue;
  const target=targets.get(s.getAttributeNS(REL,"id")),name=s.getAttribute("name");
  if(target&&name)sheets.push({name,path:worksheetPath(target)});
 }
 if(!sheets.length||sheets.length>30)throw Error("Tidak ada worksheet terlihat, atau jumlah worksheet melebihi 30.");
 const shared=await read("xl/sharedStrings.xml",true);
 const strings=shared?elements(shared,NS,"si").map(si=>elements(si,NS,"t").map(t=>t.textContent??"").join("")):[];
 if(strings.length>500000)throw Error("Terlalu banyak shared strings.");
 // Cap expanded strings as well as compressed/XML bytes (shared strings may repeat many times).
 let expandedBudget=8_000_000;
 const parsed=new Map<number,{data:Dataset;formulas:number;errors:number}>();
 async function readSheet(index:number){
  if(!Number.isInteger(index)||!sheets[index])throw Error("Worksheet tidak ditemukan.");
  const existing=parsed.get(index);if(existing)return existing;
  const doc=await read(sheets[index].path);if(!doc)throw Error("Worksheet tidak ditemukan.");
  const table=elements(doc,NS,"sheetData")[0];if(!table)throw Error("Worksheet kosong.");
  const records:string[][]=[];let formulas=0,errors=0,maxCol=0,previousRow=0,expanded=0;
  for(const row of Array.from(table.children).filter(e=>e.namespaceURI===NS&&e.localName==="row")){
   const r=Number(row.getAttribute("r")??previousRow+1);
   if(!Number.isInteger(r)||r<=previousRow||r>10001)throw Error("Worksheet maksimal 10.000 baris data, dengan header di baris pertama.");
   previousRow=r;const values:string[]=[];const seen=new Set<number>();
   for(const c of Array.from(row.children).filter(e=>e.namespaceURI===NS&&e.localName==="c")){
    const {col,row:rn}=cellColumn(c.getAttribute("r")??"");
    if(rn!==r||col>=50||seen.has(col))throw Error("Worksheet maksimal 50 kolom tanpa sel duplikat.");
    seen.add(col);const type=c.getAttribute("t")??"n";let value="";
    if(direct(c,"f")){formulas++;}
    else if(type==="e"){errors++;}
    else if(type==="inlineStr")value=elements(c,NS,"t").map(t=>t.textContent??"").join("");
    else if(type==="s"){const raw=direct(c,"v")?.textContent??"";if(!/^\d+$/.test(raw)||strings[Number(raw)]===undefined)throw Error("Shared string tidak valid.");value=strings[Number(raw)];}
    else if(["n","str","b","d"].includes(type))value=direct(c,"v")?.textContent??"";
    else throw Error("Jenis sel tidak didukung.");
    expanded+=value.length;
    if(value.length>10000||expanded>2_000_000||expanded>expandedBudget)throw Error("Isi worksheet terlalu besar setelah dibaca.");
    values[col]=value;if(value.trim())maxCol=Math.max(maxCol,col+1);
   }
   if(r===1||values.some(v=>v?.trim())||Array.from(row.children).some(c=>!!direct(c,"f")||c.getAttribute("t")==="e"))records[r-1]=values;
  }
  const headers=Array.from({length:maxCol},(_,i)=>(records[0]?.[i]??"").trim());
  if(!headers.length||headers.some(v=>!v)||new Set(headers).size!==headers.length)throw Error("Header baris pertama wajib unik dan terisi untuk semua kolom data.");
  const rows=records.slice(1).filter(Boolean).map(row=>Array.from({length:headers.length},(_,i)=>row[i]??""));
  if(!rows.length)throw Error("Worksheet tidak memiliki data.");
  const result={data:{headers,rows},formulas,errors};expandedBudget-=expanded;parsed.set(index,result);return result;
 }
 return {sheets,readSheet};
}
