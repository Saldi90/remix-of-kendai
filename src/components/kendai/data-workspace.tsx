import { useMemo,useRef,useState } from "react";
import { FileSpreadsheet, BarChart3, Download, Presentation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parseDataset,describeColumn,frequencies,histogram,summaryRows,safeCsv,type Dataset,type Delimiter,type Cell } from "@/lib/data-analysis";
import { buildAnalysisWorkbook,saveAnalysisFile } from "@/lib/analysis-workbook";
import { downloadPowerPoint } from "@/lib/powerpoint-export";
import { AdvancedAnalysis } from "./advanced-analysis";
import { openExcel, type ExcelWorkbook } from "@/lib/excel-import";
const fmt=(v:number|null)=>v===null?"—":new Intl.NumberFormat("id-ID",{maximumSignificantDigits:7}).format(v);
export function DataWorkspace(){
 const [data,setData]=useState<Dataset|null>(null),[file,setFile]=useState(""),[raw,setRaw]=useState(""),[delimiter,setDelimiter]=useState<Delimiter>(","),
 [decimal,setDecimal]=useState<"dot"|"comma">("dot"),[col,setCol]=useState(0),[mode,setMode]=useState<"numeric"|"category">("numeric"),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [workbook,setWorkbook]=useState<ExcelWorkbook|null>(null),[sheet,setSheet]=useState(0),[excelNote,setExcelNote]=useState("");
 const generation=useRef(0);
 function parse(text:string,sep:Delimiter){try{const dataset=parseDataset(text,sep);setData(dataset);setCol(0);setError("");}catch(e){setData(null);setError(e instanceof Error?e.message:"CSV belum dapat dibaca.");}}
 async function loadSheet(book:ExcelWorkbook,index:number,token:number){
  const result=await book.readSheet(index);
  if(token!==generation.current)return;
  setData(result.data);setCol(0);setSheet(index);setDecimal("dot");
  setExcelNote("Worksheet: "+book.sheets[index].name+" · Formula diabaikan: "+result.formulas+" · Sel error: "+result.errors+". Format tanggal, persen dan mata uang tidak diterapkan; angka mentah digunakan.");
 }
 async function chooseSheet(index:number){
  if(!workbook||busy)return;const token=++generation.current;setBusy(true);setData(null);setError("");setExcelNote("");setSheet(index);
  try{await loadSheet(workbook,index,token);}catch(e){if(token===generation.current)setError(e instanceof Error?e.message:"Worksheet tidak dapat dibaca.");}finally{if(token===generation.current)setBusy(false);}
 }
 async function load(f?:File){
  if(!f)return;const token=++generation.current;setBusy(true);setData(null);setRaw("");setFile("");setWorkbook(null);setExcelNote("");setError("");
  try{
   if(/\.xlsx$/i.test(f.name)){const book=await openExcel(f);if(token!==generation.current)return;setWorkbook(book);setFile(f.name);await loadSheet(book,0,token);}
   else{if(!/\.csv$/i.test(f.name)||f.size>2_000_000)throw Error("Pilih CSV maksimal 2 MB atau XLSX maksimal 5 MB.");const text=await f.text();if(token!==generation.current)return;setRaw(text);setFile(f.name);parse(text,delimiter);}
  }catch(e){if(token===generation.current)setError(e instanceof Error?e.message:"File tidak valid.");}finally{if(token===generation.current)setBusy(false);}
 }
 const stats=useMemo(()=>data?describeColumn(data,col,decimal):null,[data,col,decimal]);
 const freq=useMemo(()=>data?frequencies(data,col):null,[data,col]);
 const chart=useMemo(()=>mode==="numeric"?histogram(stats?.values??[]):freq?.rows??[],[mode,stats,freq]);
 const summary=useMemo(()=>data?summaryRows(data,col,decimal,mode):[],[data,col,decimal,mode]);
 const dist:Cell[][]=[["Kategori / interval","Frekuensi"],...(mode==="numeric"?chart:freq?.all??[]).map(r=>[r.label,r.value])];
 const max=Math.max(1,...chart.map(r=>r.value));
 function exportPpt(){
  if(!data||!stats||!freq||!chart.length)return;
  try{
   const title=("Distribusi "+data.headers[col]).slice(0,100);
   const bullets=mode==="numeric"?["Observasi numerik valid: "+stats.n,"Mean: "+fmt(stats.mean)+" · Median: "+fmt(stats.median),"SD sampel: "+fmt(stats.sd),"Kosong: "+stats.missing+" · Tidak valid: "+stats.invalid]:["Jumlah kategori: "+freq.distinct,"Observasi tidak kosong: "+(data.rows.length-freq.missing),"Kosong: "+freq.missing];
   // Numbered labels prevent truncation collisions; put the full labels in the workbook.
   const rows=chart.map((r,i)=>({label:(i+1)+". "+r.label.slice(0,29),value:r.value}));
   downloadPowerPoint([{title,bullets}],"academic",rows.length>=2?{0:{kind:"chart",rows,unit:"Frekuensi",source:"Dataset pengguna: "+file.slice(0,145),chartType:"bar"}}:{},{transition:"fade"});
  }catch(e){setError(e instanceof Error?e.message:"PPTX belum berhasil.");}
 }
 return <div className="space-y-5">
  <section className="border rounded-xl p-4 space-y-3"><div className="flex items-center gap-2 font-medium text-sm"><FileSpreadsheet className="size-5 text-primary"/> Impor dataset</div><p className="text-xs text-muted-foreground">CSV UTF-8 maksimal 2 MB atau XLSX maksimal 5 MB, 10.000 baris dan 50 kolom per worksheet. Data hanya diproses di browser, tidak diunggah ke AI atau disimpan di akun.</p>
   <div className="grid gap-3 sm:grid-cols-2"><label className="field">Pemisah CSV<select value={delimiter} disabled={busy||!!workbook} onChange={e=>{const sep=e.target.value as Delimiter;setDelimiter(sep);if(raw)parse(raw,sep);}}><option value=",">Koma (,)</option><option value=";">Titik koma (;)</option><option value={"\t"}>Tab</option></select></label><label className="field">Pemisah desimal<select value={decimal} disabled={!!workbook||busy} onChange={e=>setDecimal(e.target.value as "dot"|"comma")}><option value="dot">Titik (12.5)</option><option value="comma">Koma (12,5)</option></select></label></div>
   <input type="file" accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={busy} aria-label="Pilih dataset CSV atau XLSX" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value="";void load(f);}}/>
   {file&&<p className="text-xs break-all">{file}</p>}{busy&&<p role="status" className="text-xs">Membaca dataset…</p>}
   {workbook&&<label className="field">Worksheet<select disabled={busy} value={sheet} onChange={e=>void chooseSheet(Number(e.target.value))}>{workbook.sheets.map((s,i)=><option key={i} value={i}>{s.name}</option>)}</select></label>}
   {excelNote&&<p className="text-xs text-muted-foreground">{excelNote}</p>}
   {(raw||workbook||file)&&<Button variant="ghost" size="sm" onClick={()=>{generation.current++;setRaw("");setData(null);setWorkbook(null);setExcelNote("");setFile("");setError("");setBusy(false);}}>Hapus dataset</Button>}
  </section>
  {error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
  {data&&stats&&freq&&<><div className="grid gap-3 sm:grid-cols-2"><label className="field">Kolom analisis<select value={col} onChange={e=>setCol(Number(e.target.value))}>{data.headers.map((name,i)=><option key={i} value={i}>{name}</option>)}</select></label><label className="field">Jenis analisis<select value={mode} onChange={e=>setMode(e.target.value as "numeric"|"category")}><option value="numeric">Statistik deskriptif numerik</option><option value="category">Distribusi kategori</option></select></label></div>
   <section className="grid grid-cols-2 sm:grid-cols-4 gap-2">{(mode==="numeric"?[["N valid",stats.n],["Mean",stats.mean],["Median",stats.median],["SD sampel",stats.sd],["Minimum",stats.min],["Maksimum",stats.max],["Kosong",stats.missing],["Tidak valid",stats.invalid]] as const:[["Baris",data.rows.length],["Kategori",freq.distinct],["Terisi",data.rows.length-freq.missing],["Kosong",freq.missing]] as const).map(([label,value])=><div key={label} className="border rounded-lg p-3"><p className="text-xs text-muted-foreground">{label}</p><strong className="text-lg tabular-nums break-all">{fmt(value)}</strong></div>)}</section>
   <section className="border rounded-xl p-4 space-y-3"><div className="flex items-center gap-2 text-sm font-medium"><BarChart3 className="size-4 text-primary"/> {mode==="numeric"?"Distribusi frekuensi (6 interval)":"Frekuensi kategori"}</div>
   {!chart.length?<p className="text-xs text-muted-foreground">Tidak ada nilai yang dapat diplot.</p>:chart.map((r,i)=><div key={i} className="grid grid-cols-[minmax(0,1fr)_2fr_48px] gap-3 items-center text-xs"><span className="break-words">{r.label}</span><div className="h-3 bg-muted rounded"><div className="h-3 bg-primary rounded" style={{width:r.value/max*100+"%"}}/></div><span className="text-right tabular-nums">{r.value}</span></div>)}
   <p className="text-xs text-muted-foreground">{mode==="numeric"?"Interval sama lebar; batas terakhir inklusif. SD menggunakan n−1. Nilai kosong/tidak valid dikeluarkan.":"Maksimal lima kategori terbesar + gabungan sisanya; semua kategori tersedia dalam Excel."}</p></section>
   <div className="flex flex-wrap gap-2"><Button onClick={()=>{try{saveAnalysisFile(buildAnalysisWorkbook(summary,dist),"kendai-analisis.xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");}catch{setError("Ekspor Excel belum berhasil.");}}}><Download className="size-4"/> Excel</Button><Button variant="outline" onClick={()=>saveAnalysisFile(safeCsv(summary),"kendai-ringkasan.csv","text/csv;charset=utf-8")}>CSV ringkasan</Button><Button variant="outline" disabled={!chart.length} onClick={exportPpt}><Presentation className="size-4"/> PowerPoint</Button></div>
   <details className="border rounded-lg p-3"><summary className="cursor-pointer text-sm">Preview data · {data.rows.length} baris × {data.headers.length} kolom</summary><div className="overflow-auto mt-3"><table className="text-xs w-full"><thead><tr>{data.headers.map((h,i)=><th className="border p-2 text-left" key={i}>{h}</th>)}</tr></thead><tbody>{data.rows.slice(0,20).map((row,i)=><tr key={i}>{row.map((c,j)=><td className="border p-2 max-w-[220px] truncate" key={j}>{c}</td>)}</tr>)}</tbody></table></div></details>
   <AdvancedAnalysis key={`${generation.current}:${delimiter}:${decimal}`} data={data} decimal={decimal} filename={workbook?file+" · "+workbook.sheets[sheet].name:file}/>
   <p className="text-xs text-muted-foreground">Statistik dihitung deterministik, bukan dihasilkan model AI. Tinjau asumsi, satuan, kualitas data dan metode sebelum publikasi; tidak ada kesimpulan kausal otomatis.</p>
  </>}
 </div>;
}
