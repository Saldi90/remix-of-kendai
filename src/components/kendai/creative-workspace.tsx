import { useMemo,useState } from "react";
import { useAccount } from "./account-context";
import { CloudSnapshots } from "./cloud-snapshots";
import { Download, Palette, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PPT_THEMES,type PptThemeId } from "@/lib/agent-templates";
import { EMPTY_VISUAL,visualSvg,type VisualDraft } from "@/lib/creative-visual";
import { saveAnalysisFile } from "@/lib/analysis-workbook";
export function CreativeWorkspace({initial}:{initial?:VisualDraft}){
 const {user}=useAccount();return <CreativeEditor key={user?.id??"guest"} initial={initial}/>;
}
function CreativeEditor({initial}:{initial?:VisualDraft}){
 const [draft,setDraft]=useState<VisualDraft>(()=>structuredClone(initial??EMPTY_VISUAL)),[theme,setTheme]=useState<PptThemeId>("academic"),[layout,setLayout]=useState<"poster"|"infographic">("infographic"),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const svg=useMemo(()=>{try{return visualSvg(draft,theme,layout);}catch{return ""; }},[draft,theme,layout]);
 const url=svg?"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg):"";
 async function png(){if(!svg||busy)return;setBusy(true);setError("");try{const img=new window.Image();img.src=url;await img.decode();const c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext("2d");if(!ctx)throw Error("Canvas tidak tersedia.");ctx.drawImage(img,0,0);const blob=await new Promise<Blob|null>(resolve=>c.toBlob(resolve,"image/png"));if(!blob)throw Error("PNG gagal dibuat.");saveAnalysisFile(blob,"kendai-visual.png","image/png");}catch(e){setError(e instanceof Error?e.message:"Ekspor gagal.");}finally{setBusy(false);}}
 return <section className="border rounded-xl p-4 space-y-4"><h3 className="flex items-center gap-2 text-sm font-medium"><Palette className="size-4 text-primary"/> Creative Visual Editor</h3><p className="text-xs text-muted-foreground">Editor layout vektor lokal, tanpa foto generatif atau pencarian gambar. Teks dapat disunting; tinjau fakta dan sumber sebelum publikasi.</p>
 <div className="grid gap-4 md:grid-cols-2"><div className="space-y-3">
 <div className="grid grid-cols-2 gap-2"><label className="field">Tema<select value={theme} onChange={e=>setTheme(e.target.value as PptThemeId)}>{PPT_THEMES.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><label className="field">Format<select value={layout} onChange={e=>setLayout(e.target.value as "poster"|"infographic")}><option value="poster">Poster 3:4</option><option value="infographic">Infografis 9:16</option></select></label></div>
 <label className="field">Judul<input maxLength={80} value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))}/></label>
 <label className="field">Subjudul<input maxLength={100} value={draft.subtitle} onChange={e=>setDraft(d=>({...d,subtitle:e.target.value}))}/></label>
 {draft.blocks.map((b,i)=><div key={i} className="border rounded-lg p-3 space-y-2"><div className="flex justify-between items-center text-xs">Blok {i+1}<Button size="sm" variant="ghost" disabled={draft.blocks.length<=2} onClick={()=>setDraft(d=>({...d,blocks:d.blocks.filter((_,j)=>j!==i)}))}><Trash2 className="size-3"/>Hapus</Button></div>
 <input aria-label={"Judul blok "+(i+1)} maxLength={45} value={b.heading} onChange={e=>setDraft(d=>({...d,blocks:d.blocks.map((v,j)=>j===i?{...v,heading:e.target.value}:v)}))}/>
 <textarea aria-label={"Isi blok "+(i+1)} maxLength={150} rows={3} value={b.body} onChange={e=>setDraft(d=>({...d,blocks:d.blocks.map((v,j)=>j===i?{...v,body:e.target.value}:v)}))}/></div>)}
 <Button variant="outline" size="sm" disabled={draft.blocks.length>=4} onClick={()=>setDraft(d=>({...d,blocks:[...d.blocks,{heading:"",body:""}]}))}><Plus className="size-3"/>Tambah blok</Button>
 <label className="field">Sumber (opsional)<input maxLength={140} value={draft.source} onChange={e=>setDraft(d=>({...d,source:e.target.value}))}/></label>
 </div><div className="space-y-3">{url?<img src={url} alt="Preview poster atau infografis" className="w-full max-h-[700px] object-contain rounded-lg border"/>:<p className="text-xs text-muted-foreground">Lengkapi semua blok untuk melihat preview.</p>}
 <div className="flex flex-wrap gap-2"><Button disabled={!svg||busy} onClick={()=>saveAnalysisFile(svg,"kendai-visual.svg","image/svg+xml")}><Download className="size-4"/>SVG</Button><Button variant="outline" disabled={!svg||busy} onClick={()=>void png()}>{busy?"Membuat PNG…":"Unduh PNG"}</Button></div>{error&&<p role="alert" className="text-xs text-destructive">{error}</p>}</div></div><CloudSnapshots kind="visual" getArtifact={()=>({version:1,kind:"visual",payload:{...draft,theme,layout}})} onLoad={a=>{if(a.kind==="visual"){const {theme,layout,...v}=a.payload;setDraft(v);setTheme(theme);setLayout(layout);setError("");}}}/></section>;
}
