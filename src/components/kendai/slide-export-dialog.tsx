import { useState } from "react";
import { automaticVisuals } from "@/lib/auto-slide-visuals";
import { Download, Image, BarChart3, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { PPT_THEMES, type PptThemeId } from "@/lib/agent-templates";
import { downloadPowerPoint, type SlideDraft } from "@/lib/powerpoint-export";
import { parseChartRows, readSlideImage, validateVisual, type SlideVisuals } from "@/lib/slide-visuals";
export function SlideExportDialog({slides,theme,userTask="",onClose}:{slides:SlideDraft[];theme:PptThemeId;userTask?:string;onClose:()=>void}) {
  const [selectedTheme,setTheme]=useState(theme);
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
  function remove(){setVisuals(prev=>{const next={...prev};delete next[index];return next;});setInput("");setSource("");setUnit("");setError("");}
  return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}>
    <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
      <DialogTitle>Siapkan PowerPoint</DialogTitle><DialogDescription>Visual sudah dipilih otomatis sesuai storyboard. Langsung unduh atau sesuaikan tema dan visual secara opsional.</DialogDescription>
      <label className="field">Template<select value={selectedTheme} onChange={e=>setTheme(e.target.value as PptThemeId)}>{PPT_THEMES.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <label className="field">Slide<select value={index} disabled={busy} onChange={e=>selectSlide(Number(e.target.value))}>{slides.map((s,i)=><option key={i} value={i}>{i+1}. {s.title}{visuals[i]?" • visual":""}</option>)}</select></label>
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
      <p className="text-xs text-muted-foreground">{Object.keys(visuals).length} dari {slides.length} slide memiliki visual. Grafik berupa shape dan label editable, bukan chart dengan spreadsheet tertanam.</p>
      <Button disabled={busy} onClick={()=>{try{downloadPowerPoint(slides,selectedTheme,visuals);onClose();}catch(e){setError(e instanceof Error?e.message:"Ekspor belum berhasil.");}}}><Download className="size-4"/> Unduh PPTX</Button>
    </DialogContent>
  </Dialog>;
}
