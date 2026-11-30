import { useMemo,useState } from "react";
import { Activity, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildAnalysisWorkbook, saveAnalysisFile } from "@/lib/analysis-workbook";
import { safeCsv, type Dataset, type Cell } from "@/lib/data-analysis";
import { linearAnalysis, pairedAnalysis, welchAnalysis, type AnalysisMethod, type DecimalMode, type AnalysisResult } from "@/lib/advanced-analysis";
const fmt=(v:Cell)=>v===null?"Tidak terdefinisi":typeof v==="number"?(v!==0&&Math.abs(v)<0.0001?v.toExponential(4):new Intl.NumberFormat("id-ID",{maximumSignificantDigits:7}).format(v)):v;
function Scatter({result}:{result:AnalysisResult}){
 const pts=result.points??[];if(!pts.length||!result.line)return null;
 const xmin=Math.min(...pts.map(p=>p.x)),xmax=Math.max(...pts.map(p=>p.x)),ymin=Math.min(...pts.map(p=>p.y)),ymax=Math.max(...pts.map(p=>p.y));
 const x=(n:number)=>44+(n-xmin)/(xmax-xmin)*490;
 const y=(n:number)=>228-(n-ymin)/(ymax-ymin)*205;
 const step=Math.max(1,Math.ceil(pts.length/1000)),line=result.line;
 const sampled=pts.filter((_,i)=>i%step===0);
 const meanX=pts.reduce((s,p)=>s+p.x/pts.length,0),meanY=pts.reduce((s,p)=>s+p.y/pts.length,0);
 const ly=(v:number)=>meanY+line.slope*(v-meanX);
 return <figure className="rounded-lg border p-2">
 <svg viewBox="0 0 570 265" role="img" aria-label="Scatter plot dan garis regresi OLS" className="w-full max-h-80">
 <defs><clipPath id="kendai-scatter-area"><rect x="44" y="23" width="490" height="205"/></clipPath></defs>
 <path d="M44 23 V228 H534" stroke="currentColor" fill="none" opacity=".5"/>
 <g clipPath="url(#kendai-scatter-area)">{sampled.map((p,i)=><circle key={i} cx={x(p.x)} cy={y(p.y)} r="2.5" fill="var(--primary)" opacity=".6"/>)}<line x1={x(xmin)} x2={x(xmax)} y1={y(ly(xmin))} y2={y(ly(xmax))} stroke="#d97706" strokeWidth="2"/></g>
 <g fontSize="10" fill="currentColor"><text x="44" y="243">{fmt(xmin)}</text><text x="534" y="243" textAnchor="end">{fmt(xmax)}</text><text x="38" y="228" textAnchor="end">{fmt(ymin)}</text><text x="38" y="23" textAnchor="end">{fmt(ymax)}</text><text x="290" y="259" textAnchor="middle">X</text><text x="12" y="125">Y</text></g>
 </svg><figcaption className="text-xs text-muted-foreground">Titik {sampled.length}/{pts.length} pasangan ditampilkan; perhitungan menggunakan seluruh pasangan valid.</figcaption></figure>;
}
export function AdvancedAnalysis({data,decimal,filename}:{data:Dataset;decimal:DecimalMode;filename:string}){
 const [method,setMethod]=useState<AnalysisMethod>("linear"),[x,setX]=useState(0),[y,setY]=useState(1),[a,setA]=useState(""),[b,setB]=useState(""),[result,setResult]=useState<AnalysisResult|null>(null),[error,setError]=useState("");
 const groups=useMemo(()=>Array.from(new Set(data.rows.map(r=>(r[x]??"").trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b)),[data,x]);
 const tooMany=groups.length>100;
 function clear(){setResult(null);setError("");}
 function run(){clear();try{setResult(method==="linear"?linearAnalysis(data,x,y,decimal):method==="paired"?pairedAnalysis(data,x,y,decimal):welchAnalysis(data,x,y,a,b,decimal));}catch(e){setError(e instanceof Error?e.message:"Analisis belum berhasil.");}}
 if(data.headers.length<2)return <section className="border rounded-xl p-4"><h3 className="font-medium text-sm">Analisis lanjutan</h3><p className="text-xs text-muted-foreground">Impor dataset dengan minimal dua kolom.</p></section>;
 const options=data.headers.map((h,i)=><option key={i} value={i}>{h}</option>);
 const rows:Cell[][]=result?[["Statistik","Nilai"],["Sumber",filename],...result.rows,["Asumsi",result.note]]:[];
 return <section className="border rounded-xl p-4 space-y-4">
 <h3 className="flex items-center gap-2 text-sm font-medium"><Activity className="size-4 text-primary"/> Advanced Data Analytics</h3>
 <label className="field">Metode<select value={method} onChange={e=>{setMethod(e.target.value as AnalysisMethod);setA("");setB("");clear();}}><option value="linear">Pearson & regresi linear sederhana</option><option value="paired">Uji t berpasangan</option><option value="welch">Uji t Welch (dua kelompok independen)</option></select></label>
 <div className="grid gap-3 sm:grid-cols-2">
 <label className="field">{method==="linear"?"Variabel X":method==="paired"?"Sebelum":"Kolom kelompok"}<select value={x} onChange={e=>{setX(Number(e.target.value));setA("");setB("");clear();}}>{options}</select></label>
 <label className="field">{method==="linear"?"Variabel Y":method==="paired"?"Sesudah":"Kolom nilai numerik"}<select value={y} onChange={e=>{setY(Number(e.target.value));clear();}}>{options}</select></label>
 </div>
 {method==="welch"&&(tooMany?<p className="text-xs text-destructive">Kolom kelompok berisi lebih dari 100 kategori. Pilih kolom kategoris yang sesuai.</p>:<div className="grid gap-3 sm:grid-cols-2">{([[a,setA,"Kelompok A"],[b,setB,"Kelompok B"]] as const).map(([value,set,label])=><label key={label} className="field">{label}<select value={value} onChange={e=>{set(e.target.value);clear();}}><option value="">Pilih kategori</option>{groups.map(g=><option key={g} value={g}>{g.slice(0,140)}</option>)}</select></label>)}</div>)}
 <p className="text-xs text-muted-foreground">{method==="linear"?"Hubungan dua variabel numerik; model OLS dengan intercept.":method==="paired"?"Bandingkan perubahan pada pasangan yang sama; selisih = sesudah − sebelum.":"Bandingkan mean dua kelompok independen tanpa asumsi varians sama."} Uji dua sisi, IK 95%, tanpa imputasi data.</p>
 <Button type="button" onClick={run} disabled={x===y||(method==="welch"&&(tooMany||!a||!b||a===b))}>Hitung analisis</Button>
 {error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
 {result&&<div className="space-y-3" aria-live="polite">
 {result.points&&<Scatter result={result}/>}
 <div className="overflow-auto"><table className="w-full text-xs"><thead><tr><th className="border p-2 text-left">Statistik</th><th className="border p-2 text-left">Nilai</th></tr></thead><tbody>{result.rows.map(([label,value],i)=><tr key={i}><th scope="row" className="border p-2 text-left font-normal">{label}</th><td className="border p-2 break-words tabular-nums">{fmt(value)}</td></tr>)}</tbody></table></div>
 <p className="text-xs text-muted-foreground">{result.p===null?"Inferensi tidak tersedia untuk konfigurasi data ini.":result.p<0.05?"p < 0,05: hasil memenuhi ambang konvensional, dengan syarat asumsi terpenuhi.":"p ≥ 0,05: bukti tidak cukup untuk menolak hipotesis nol pada ambang 0,05. Ini tidak membuktikan tidak ada efek."}</p>
 <p className="text-xs text-muted-foreground">{result.note} Tidak ada koreksi pengujian berganda; jangan memilih hasil hanya karena p kecil.</p>
 <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>{try{saveAnalysisFile(buildAnalysisWorkbook(rows,[["Keterangan"],["Data mentah tidak disertakan"]]),"kendai-analisis-lanjutan.xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");}catch{setError("Ekspor Excel gagal.");}}}><Download className="size-4"/>Excel hasil</Button><Button variant="outline" onClick={()=>saveAnalysisFile(safeCsv(rows),"kendai-analisis-lanjutan.csv","text/csv;charset=utf-8")}>CSV hasil</Button></div>
 </div>}
 </section>;
}
