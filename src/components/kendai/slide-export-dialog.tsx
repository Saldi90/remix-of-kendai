import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { generateSlideImage } from "@/lib/slide-image.functions";
import { chooseImageSlides } from "@/lib/slide-image-policy";
import { useAccount } from "./account-context";
import { SlidePreview } from "./slide-preview";
import { automaticVisuals } from "@/lib/auto-slide-visuals";
import { Download, Image, BarChart3, Trash2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { PPT_THEMES, type PptThemeId } from "@/lib/agent-templates";
import { downloadPowerPoint, type SlideDraft } from "@/lib/powerpoint-export";
import { parseChartRows, readSlideImage, validateVisual, type SlideVisuals } from "@/lib/slide-visuals";
export function SlideExportDialog({slides,theme,userTask="",onClose}:{slides:SlideDraft[];theme:PptThemeId;userTask?:string;onClose:()=>void}) {
  const [selectedTheme,setTheme]=useState(theme);
  const [drafts,setDrafts]=useState<SlideDraft[]>(()=>slides.map(s=>({...s,bullets:[...s.bullets]})));
  const { account }=useAccount();
  const generate=useServerFn(generateSlideImage);
  const generating=useRef(false);
  const [imageConsent,setImageConsent]=useState(false);
  const [progress,setProgress]=useState("");
  const [index,setIndex]=useState(0);
  const [visuals,setVisuals]=useState<SlideVisuals>(()=>automaticVisuals(slides,userTask));
  const [input,setInput]=useState("");
  const [source,setSource]=useState("");
  const [unit,setUnit]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const current=visuals[index];
  function selectSlide(i:number){setIndex(i);setError("");const v=visuals[i];setInput(v?.kind==="chart"?v.rows.map(row=>row.label+";"+row.value).join("\n"):"");setSource(v?.kind==="chart"?v.source:"");setUnit(v?.kind==="chart"?v.unit:"");}
  function saveChart(){try{const chart={kind:"chart" as const,rows:parseChartRows(input),source:source.trim(),unit:unit.trim()};validateVisual(chart);setVisuals(prev=>({...prev,[index]:chart}));setError("");}catch(e){setError(e instanceof Error?e.message:"Grafik tidak valid.");}}
  async function addImage(file?:File){if(!file||busy)return;setBusy(true);setError("");try{const image=await readSlideImage(file);setVisuals(prev=>({...prev,[index]:image}));}catch(e){setError(e instanceof Error?e.message:"Gambar tidak valid.");}finally{setBusy(false);}}
  function updateDraft(change:Partial<SlideDraft>){setDrafts(previous=>previous.map((s,i)=>i===index?{...s,...change}:s));}
  async function generateImages(){
    if(generating.current||busy||!imageConsent||!account?.isAdmin)return;
    const targets=chooseImageSlides(drafts,visuals);if(!targets.length)return;
    generating.current=true;setBusy(true);setError("");let done=0;
    try{for(const target of targets){setProgress("Membuat gambar "+(done+1)+"/"+targets.length+"…");const s=drafts[target];const result=await generate({data:{title:s.title,bullets:s.bullets,theme:selectedTheme}});const raw=atob(result.base64);const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));const image=await readSlideImage(new File([bytes], "gambar-ai.jpg",{type:result.mime}));setVisuals(previous=>({...previous,[target]:{...image,caption:"Ilustrasi generatif AI · bukan dokumentasi nyata"}}));done++;}setProgress(done+" gambar AI diterapkan.");}catch{setError("Sebagian gambar belum tersedia. Ilustrasi lokal dipertahankan; periksa konfigurasi admin atau batas penggunaan.");setProgress(done?done+" gambar berhasil diterapkan.":"");}finally{generating.current=false;setBusy(false);}
  }
  function remove(){setVisuals(prev=>{const next={...prev};delete next[index];return next;});setInput("");setSource("");setUnit("");setError("");}
  return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}>
    <DialogContent className="w-[min(95vw,960px)] sm:max-w-[960px] max-h-[90vh] overflow-y-auto">
      <DialogTitle>Editor presentasi KendAI</DialogTitle><DialogDescription>Preview, sunting uraian, pilih tema, dan unduh PowerPoint editable. Preview merupakan pendekatan layout ekspor, bukan render PowerPoint.</DialogDescription>
      <label className="field">Template<select value={selectedTheme} disabled={busy} onChange={e=>setTheme(e.target.value as PptThemeId)}>{PPT_THEMES.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <label className="field">Slide<select value={index} disabled={busy} onChange={e=>selectSlide(Number(e.target.value))}>{drafts.map((s,i)=><option key={i} value={i}>{i+1}. {s.title}{visuals[i]?" • visual":""}</option>)}</select></label>
      <div className="slide-editor-layout">
        <div className="slide-editor-thumbs" aria-label="Daftar slide">{drafts.map((s,i)=><button type="button" key={i} disabled={busy} aria-pressed={index===i} onClick={()=>selectSlide(i)}><span>{i+1}</span><span>{s.title}</span></button>)}</div>
        <div className="space-y-3 min-w-0"><SlidePreview slide={drafts[index]} visual={current} theme={selectedTheme} index={index} total={drafts.length}/>
          <label className="field">Judul slide<input maxLength={100} disabled={busy} value={drafts[index].title} onChange={e=>updateDraft({title:e.target.value})}/></label>
          <label className="field">Isi slide (satu poin per baris)<textarea rows={5} maxLength={705} disabled={busy} value={drafts[index].bullets.join("\n")} onChange={e=>updateDraft({bullets:e.target.value.split("\n").slice(0,5).map(b=>b.slice(0,140))})}/></label>
          <Button variant="outline" size="sm" disabled={busy} onClick={()=>{const next=automaticVisuals(drafts,userTask);setVisuals(previous=>{const result={...previous};if(next[index])result[index]=next[index];else delete result[index];return result;});}}>Perbarui visual slide</Button>
        </div>
      </div>
      {account?.isAdmin && <section className="border rounded-lg p-3 space-y-2"><div className="flex gap-2 items-center text-sm font-medium"><Sparkles className="size-4 text-primary"/> Gambar generatif AI · uji coba admin</div><p className="text-xs text-muted-foreground">Otomatis memilih hingga dua slide konsep. Memerlukan konfigurasi API gambar terpisah dan menimbulkan biaya provider. Grafik dan diagram dipertahankan.</p><label className="flex gap-2 items-start text-xs"><input type="checkbox" checked={imageConsent} disabled={busy} onChange={e=>setImageConsent(e.target.checked)}/>Saya mengizinkan pengiriman judul dan isi slide ke OpenAI; tidak ada data rahasia.</label><Button variant="outline" disabled={busy||!imageConsent||!chooseImageSlides(drafts,visuals).length} onClick={()=>void generateImages()}><Sparkles className="size-4"/> Buat gambar otomatis</Button>{progress&&<p role="status" className="text-xs">{progress}</p>}</section>}
      <details className="border rounded-lg p-3 space-y-2"><summary className="cursor-pointer text-sm">Sesuaikan visual (opsional)</summary>
      <div className="border rounded-lg p-3 space-y-2"><div className="flex items-center gap-2 text-sm"><BarChart3 className="size-4 text-primary"/> Grafik batang</div>
        <p className="text-xs text-muted-foreground">Masukkan angka asli (2–6 baris), format kategori;nilai. Tidak ada data contoh yang otomatis digunakan.</p>
        <label className="field">Data<textarea rows={4} maxLength={500} value={input} onChange={e=>setInput(e.target.value)} placeholder={"Kategori A;10\nKategori B;20"} /></label>
        <label className="field">Satuan (opsional)<input maxLength={30} value={unit} onChange={e=>setUnit(e.target.value)} placeholder="Contoh: persen, orang" /></label>
        <label className="field">Sumber data (wajib)<input maxLength={180} value={source} onChange={e=>setSource(e.target.value)} placeholder="Sumber dan tahun / data pengguna" /></label>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={saveChart}>Terapkan grafik pada slide</Button>
      </div>
      <div className="border rounded-lg p-3 space-y-2"><div className="flex items-center gap-2 text-sm"><Image className="size-4 text-primary"/> Gambar</div><p className="text-xs text-muted-foreground">PNG/JPG maksimal 5 MB; gunakan gambar yang Anda berhak gunakan. Satu visual per slide (gambar atau grafik).</p>
        <input aria-label="Unggah gambar untuk slide" type="file" accept="image/png,image/jpeg" disabled={busy} className="text-xs w-full" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value="";void addImage(f);}} />
        {current?.kind==="image"&&<label className="field">Keterangan / sumber gambar<input maxLength={180} value={current.caption} onChange={e=>{const caption=e.target.value;setVisuals(prev=>({...prev,[index]:{...current,caption}}));}} /></label>}
      </div>
      {current&&<div className="flex items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{current.kind==="chart"?current.rows.length+" kategori grafik diterapkan":current.kind==="image"?"Gambar diterapkan":current.kind==="diagram"?"Diagram konsep otomatis":"Ilustrasi vektor otomatis"}</p><Button variant="ghost" size="sm" onClick={remove} disabled={busy}><Trash2 className="size-3"/> Hapus visual</Button></div>}
      </details>
      {error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">{Object.keys(visuals).length} dari {drafts.length} slide memiliki visual. Grafik berupa shape dan label editable, bukan chart dengan spreadsheet tertanam.</p>
      <Button disabled={busy} onClick={()=>{try{downloadPowerPoint(drafts.map(s=>({...s,title:s.title.trim(),bullets:s.bullets.map(b=>b.trim()).filter(Boolean)})),selectedTheme,visuals);onClose();}catch(e){setError(e instanceof Error?e.message:"Ekspor belum berhasil.");}}}><Download className="size-4"/> Unduh PPTX</Button>
    </DialogContent>
  </Dialog>;
}
