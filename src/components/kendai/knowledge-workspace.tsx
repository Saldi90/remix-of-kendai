import { useMemo,useState } from "react";
import { BookOpen, Download, Search, Trash2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useAccount } from "./account-context";
import { CloudSnapshots } from "./cloud-snapshots";
import { knowledgeLibrary,searchPassages,makeKnowledgePrompt,MAX_DOCUMENTS,type KnowledgeLibrary } from "@/lib/knowledge-library";
import { saveAnalysisFile } from "@/lib/analysis-workbook";
export function KnowledgeWorkspace(){
 const {user,ready}=useAccount();
 if(!ready)return <p className="text-sm text-muted-foreground">Memeriksa akun…</p>;
 return <LibraryEditor key={user?.id??"guest"}/>;
}
function LibraryEditor(){
 const [library,setLibrary]=useState<KnowledgeLibrary>({title:"Perpustakaan akademik",documents:[]}),[title,setTitle]=useState(""),[source,setSource]=useState(""),[text,setText]=useState(""),[query,setQuery]=useState(""),[question,setQuestion]=useState(""),[selected,setSelected]=useState<string[]>([]),[error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const results=useMemo(()=>searchPassages(library,query),[library,query]);
 function replace(next:unknown){setLibrary(knowledgeLibrary.parse(next));setSelected([]);setMessage("");setError("");}
 function add(){
  try{replace({...library,documents:[...library.documents,{id:crypto.randomUUID(),title,source,text}]});setTitle("");setSource("");setText("");setMessage("Dokumen ditambahkan ke perpustakaan sementara.");}
  catch(e){setError(e instanceof Error?e.message:"Dokumen belum dapat ditambahkan.");}
 }
 async function read(f:File|undefined,backup=false){
  if(!f||busy)return;setBusy(true);setError("");setMessage("");
  try{
   if(backup){if(f.size>100_000)throw Error("Cadangan maksimal 100 KB.");if(!window.confirm("Ganti isi perpustakaan dengan cadangan ini?"))return;replace(JSON.parse(await f.text()));}
   else{if(!/\.(txt|md|csv)$/i.test(f.name)||f.size>80_000)throw Error("Pilih TXT, MD atau CSV maksimal 80 KB.");const value=await f.text();if(value.includes("\0")||value.length>30000)throw Error("Teks tidak valid atau melebihi 30.000 karakter.");setTitle(f.name.slice(0,120));setText(value);setSource("");setMessage("Teks dibaca. Tinjau judul dan sumber, lalu tambahkan dokumen.");}
  }catch(e){setError(e instanceof Error?e.message:"File belum dapat dibaca.");}finally{setBusy(false);}
 }
 function copy(){setError("");setMessage("");try{const prompt=makeKnowledgePrompt(question,results.filter(r=>selected.includes(r.id)));void navigator.clipboard.writeText(prompt).then(()=>setMessage("Konteks disalin. Tinjau informasi sensitif, lalu tempel dan kirim sendiri ke AI Chat atau Academic Agent. Belum ada data dikirim ke AI.")).catch(()=>setError("Clipboard belum dapat diakses."));}catch(e){setError(e instanceof Error?e.message:"Konteks tidak valid.");}}
 return <div className="space-y-4"><section className="border rounded-xl p-4 space-y-3"><h2 className="flex gap-2 items-center text-sm font-medium"><BookOpen className="size-4 text-primary"/> Academic Knowledge Base</h2><p className="text-xs text-muted-foreground">Teks diproses di browser. Simpan cadangan atau snapshot cloud secara eksplisit; isi editor hilang saat ditutup. Maksimal 12 dokumen, 30.000 karakter per dokumen, 80 KB total. Jangan masukkan dokumen rahasia tanpa izin.</p>
 <label className="field">Nama perpustakaan<input maxLength={100} value={library.title} onChange={e=>setLibrary(v=>({...v,title:e.target.value}))}/></label>
 <label className="field">Impor teks<input type="file" accept=".txt,.md,.csv" disabled={busy} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value="";void read(f);}}/></label>
 <div className="grid gap-2 sm:grid-cols-2"><label className="field">Judul dokumen<input maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="field">Sumber / DOI / halaman (opsional)<input maxLength={200} value={source} onChange={e=>setSource(e.target.value)}/></label></div>
 <label className="field">Isi teks atau kutipan<textarea rows={7} maxLength={30000} value={text} onChange={e=>setText(e.target.value)} placeholder="Tempel kutipan dari artikel, PDF atau DOCX di sini."/></label><Button disabled={busy||!title.trim()||!text.trim()||library.documents.length>=MAX_DOCUMENTS} onClick={add}>Tambahkan dokumen</Button>
 <div className="space-y-2">{library.documents.map(d=><details key={d.id} className="border rounded-lg p-3"><summary className="text-sm cursor-pointer break-words">{d.title} · {d.text.length} karakter</summary><p className="text-xs text-muted-foreground break-words">{d.source||"Sumber belum diisi"}</p><pre className="whitespace-pre-wrap break-words max-h-48 overflow-auto text-xs mt-2">{d.text}</pre><Button size="sm" variant="ghost" onClick={()=>{if(window.confirm("Hapus dokumen dari perpustakaan sementara?"))replace({...library,documents:library.documents.filter(v=>v.id!==d.id)});}}><Trash2 className="size-3"/>Hapus</Button></details>)}</div>
 <div className="flex flex-wrap gap-2 items-center"><Button variant="outline" onClick={()=>{try{saveAnalysisFile(JSON.stringify(knowledgeLibrary.parse(library),null,2),"kendai-library.json","application/json");setError("");}catch{setError("Perpustakaan tidak valid.");}}}><Download className="size-4"/>Cadangan JSON</Button><label className="text-xs">Impor cadangan<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value="";void read(f,true);}}/></label></div>
 </section><section className="border rounded-xl p-4 space-y-3"><h2 className="flex gap-2 items-center text-sm font-medium"><Search className="size-4 text-primary"/> Pencarian kutipan lokal</h2><label className="field">Kata kunci<input maxLength={200} value={query} onChange={e=>{setQuery(e.target.value);setSelected([]);setMessage("");}}/></label><p className="text-xs text-muted-foreground">Pencarian kata utuh, bukan semantic/vector search. Skor adalah jumlah kata kunci yang ditemukan, bukan tingkat kebenaran.</p>
 {query.trim()&&!results.length&&<p role="status" className="text-xs">Tidak ada kutipan yang cocok.</p>}
 <div className="max-h-[520px] overflow-auto space-y-2">{results.map(r=><label key={r.id} className="block border rounded-lg p-3 space-y-1 cursor-pointer"><span className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" checked={selected.includes(r.id)} disabled={!selected.includes(r.id)&&selected.length>=6} onChange={e=>setSelected(prev=>e.target.checked?[...prev,r.id]:prev.filter(id=>id!==r.id))}/>{r.title} · cocok {r.score}</span><p className="text-xs text-muted-foreground">Offset teks {r.start}–{r.end} · {r.source||"Sumber belum diisi"}</p><p className="text-xs whitespace-pre-wrap break-words">{r.text}</p></label>)}</div>
 <label className="field">Pertanyaan analisis<textarea rows={3} maxLength={1000} value={question} onChange={e=>setQuestion(e.target.value)}/></label><div className="flex flex-wrap gap-2"><Button disabled={!selected.length||!question.trim()} onClick={copy}>Salin konteks AI ({selected.length}/6)</Button><Button asChild variant="outline"><Link to="/" search={{agent:"academic"}}>Buka Academic Agent</Link></Button></div>
 </section><CloudSnapshots kind="library" getArtifact={()=>({version:1,kind:"library",payload:knowledgeLibrary.parse(library)})} onLoad={a=>{if(a.kind==="library")replace(a.payload);}}/>
 {error&&<p role="alert" className="text-xs text-destructive whitespace-pre-wrap">{error}</p>}{message&&<p role="status" className="text-xs">{message}</p>}</div>;
}
