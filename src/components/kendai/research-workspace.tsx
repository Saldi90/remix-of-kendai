import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Search, BookOpen, Download, Copy, ExternalLink, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccount } from "./account-context";
import { AccountDialog } from "./account-dialog";
import { searchResearch } from "@/lib/research.functions";
import { doiUrl, normalizeDoi, referenceText, toRis, toBibTex, toResearchMatrix, REVIEW_FIELDS, type ResearchWork, type ResearchSource, type ReviewMatrix } from "@/lib/research";
import { toast } from "sonner";

type SearchInput = { query: string; source: ResearchSource; mode: "search" | "doi"; fromYear?: number; toYear?: number; page: number };
type Result = Awaited<ReturnType<typeof searchResearch>>;

export function ResearchWorkspace() {
  const { user, ready } = useAccount();
  return <ResearchView key={user?.id ?? "guest"} signedIn={!!user} ready={ready} />;
}

function ResearchView({ signedIn, ready }: { signedIn: boolean; ready: boolean }) {
  const lookup = useServerFn(searchResearch);
  const [auth, setAuth] = useState(false);
  const [mode, setMode] = useState<"search" | "doi">("search");
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<ResearchSource>("Crossref");
  const [notes, setNotes] = useState<ReviewMatrix>({});
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<Result>();
  const [last, setLast] = useState<SearchInput>();
  const [selected, setSelected] = useState<ResearchWork[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  async function run(input: SearchInput) {
    if (!ready || pending.current) return;
    if (!signedIn) { setAuth(true); return; }
    if (input.query.trim().length < 3 || (input.mode === "doi" && !normalizeDoi(input.query))) { setError("Masukkan kata kunci atau DOI yang valid."); return; }
    if (input.fromYear && input.toYear && input.fromYear > input.toYear) { setError("Tahun awal tidak boleh melebihi tahun akhir."); return; }
    pending.current = true;
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      const data = await lookup({ data: input });
      setResult(data);
      setLast(input);
    } catch {
      setError("Pencarian belum berhasil. Periksa koneksi, DOI, atau coba lagi setelah beberapa saat.");
    } finally { pending.current = false; setBusy(false); }
  }
  function toggle(work: ResearchWork) {
    setSelected(previous => previous.some(w => w.doi === work.doi) ? previous.filter(w => w.doi !== work.doi) : previous.length < 100 ? [...previous, work] : previous);
  }
  async function copy(work: ResearchWork) {
    try { await navigator.clipboard.writeText(referenceText(work)); toast.success("Referensi disalin."); }
    catch { toast.error("Referensi belum berhasil disalin."); }
  }
  function download(format: "ris" | "bib" | "csv") {
    const content = format === "csv" ? toResearchMatrix(selected, notes) : format === "bib" ? toBibTex(selected) : toRis(selected);
    const url = URL.createObjectURL(new Blob([content], { type: format === "csv" ? "text/csv;charset=utf-8" : "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "kendai-" + (format === "csv" ? "research-matrix" : "referensi") + "." + format;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className="research-workspace">
    <div className="research-panel space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={mode === "search" ? "default" : "outline"} onClick={() => { setMode("search"); setError(""); }} disabled={busy}>Cari literatur</Button>
        <Button type="button" size="sm" variant={mode === "doi" ? "default" : "outline"} onClick={() => { setMode("doi"); setError(""); }} disabled={busy}>Periksa DOI</Button>
      </div>
      <form className="space-y-3" onSubmit={e => { e.preventDefault(); void run({ query: query.trim(), source, mode, page: 1, ...(mode === "search" && from ? { fromYear: Number(from) } : {}), ...(mode === "search" && to ? { toYear: Number(to) } : {}) }); }}>
        <label className="field">Sumber literatur<select value={source} onChange={e => setSource(e.target.value as ResearchSource)} disabled={busy}><option value="Crossref">Crossref</option><option value="OpenAlex">OpenAlex</option></select></label>
        {source === "OpenAlex" && <p className="text-xs text-muted-foreground">OpenAlex memerlukan API key server yang aktif. Gunakan Crossref jika belum tersedia.</p>}
        <label className="field">{mode === "search" ? "Topik atau judul artikel" : "DOI atau tautan doi.org"}
          <input required minLength={3} maxLength={250} value={query} onChange={e => setQuery(e.target.value)} placeholder={mode === "search" ? "Contoh: artificial intelligence in legal education" : "10.xxxx/xxxxx"} disabled={busy} />
        </label>
        {mode === "search" && <div className="form-grid">
          <label className="field">Dari tahun<input type="number" min={1900} max={2100} step={1} value={from} onChange={e => setFrom(e.target.value)} placeholder="Semua tahun" disabled={busy} /></label>
          <label className="field">Sampai tahun<input type="number" min={1900} max={2100} step={1} value={to} onChange={e => setTo(e.target.value)} placeholder="Semua tahun" disabled={busy} /></label>
        </div>}
        <Button type="submit" disabled={busy || !ready}><Search className="size-4" />{busy ? "Mencari…" : mode === "doi" ? "Periksa DOI" : "Cari artikel"}</Button>
      </form>
      <p className="text-xs text-muted-foreground leading-relaxed">Kata kunci diteruskan ke penyedia yang dipilih. Jangan masukkan data pribadi atau rahasia. Hasil merupakan metadata bibliografi, bukan verifikasi isi, kualitas, atau status jurnal.</p>
    </div>
    <div className="flex flex-wrap items-center gap-2 justify-between mt-5">
      <span className="text-xs text-muted-foreground">{selected.length} referensi dipilih · tersimpan sementara di halaman ini</span>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" disabled={!selected.length} onClick={() => { setSelected([]); setNotes({}); }}>Kosongkan pilihan</Button>
        <Button size="sm" variant="outline" disabled={!selected.length} onClick={() => download("ris")}><Download className="size-4" /> RIS</Button>
        <Button size="sm" variant="outline" disabled={!selected.length} onClick={() => download("bib")}>BibTeX</Button>
        <Button size="sm" variant="outline" disabled={!selected.length} onClick={() => download("csv")}>Matrix CSV</Button>
      </div>
    </div>
    {error && <p role="alert" className="text-sm text-destructive mt-4">{error}</p>}
    {busy && <p role="status" className="text-sm text-muted-foreground mt-4">Mengambil metadata literatur…</p>}
    {result && <div className="space-y-3 mt-4">
      <p role="status" className="text-xs text-muted-foreground">{result.total.toLocaleString("id-ID")} hasil dilaporkan {result.source} · halaman {result.page}</p>
      {!result.works.length && <p className="text-sm">Tidak ada metadata yang cocok di {result.source}. DOI yang tidak ditemukan belum tentu tidak terdaftar di sumber lain.</p>}
      {result.works.map(work => <article className="research-result" key={work.doi}>
        <div className="flex gap-2 items-start">
          <input type="checkbox" checked={selected.some(w => w.doi === work.doi)} onChange={() => toggle(work)} aria-label={"Pilih " + work.title} disabled={selected.length >= 100 && !selected.some(w => w.doi === work.doi)} className="mt-1 accent-primary" />
          <div className="min-w-0 flex-1 space-y-2">
            <span className="text-[10px] text-primary flex items-center gap-1"><CheckCircle2 className="size-3" /> Metadata ditemukan di {work.source ?? result.source}</span>
            <h3 className="text-sm font-semibold leading-relaxed break-words">{work.title}</h3>
            <p className="text-xs text-muted-foreground break-words">{work.authors.slice(0, 8).join("; ") || "Penulis tidak tercatat"}{work.authors.length > 8 ? " et al." : ""} · {work.year ?? "Tahun tidak tercatat"}</p>
            <p className="text-xs text-muted-foreground break-words">{work.journal || "Sumber tidak tercatat"}{work.citationCount !== null ? " · " + work.citationCount + " sitasi tercatat " + (work.source ?? result.source) : ""}</p>
            <a className="text-xs text-primary break-all hover:underline" href={doiUrl(work.doi)} target="_blank" rel="noopener noreferrer">{work.doi}</a>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" asChild><a href={doiUrl(work.doi)} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-3" /> Buka sumber</a></Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => void copy(work)}><Copy className="size-3" /> Salin metadata</Button>
            </div>
          </div>
        </div>
      </article>)}
      {last?.mode === "search" && <div className="flex justify-between gap-3">
        <Button variant="outline" size="sm" disabled={busy || result.page <= 1} onClick={() => void run({ ...last, page: result.page - 1 })}>Sebelumnya</Button>
        <Button variant="outline" size="sm" disabled={busy || result.page >= 20 || result.page * 10 >= result.total} onClick={() => void run({ ...last, page: result.page + 1 })}>Berikutnya</Button>
      </div>}
    </div>}
    {!!selected.length && <details className="research-panel mt-5"><summary className="cursor-pointer text-sm font-medium flex items-center gap-2"><BookOpen className="size-4" /> Referensi pilihan ({selected.length})</summary>
      <div className="space-y-3 mt-3">{selected.map(work => <div key={work.doi} className="flex items-start gap-2"><p className="text-xs leading-relaxed flex-1 break-words">{referenceText(work)}</p><Button variant="ghost" size="sm" onClick={() => toggle(work)}>Hapus</Button></div>)}</div>
    </details>}
    {!!selected.length && <details className="research-panel mt-5">
      <summary className="cursor-pointer text-sm font-medium">Research Matrix & Literature Review</summary>
      <p className="text-xs text-muted-foreground mt-3">Catatan telaah manual. Baca artikel sebelum mengisi. KendAI tidak menyimpulkan metode, hasil, atau research gap dari metadata saja. Catatan bersifat sementara; ekspor CSV sebelum meninggalkan halaman.</p>
      <div className="space-y-4 mt-4">{selected.map(work => <details key={work.doi} className="border rounded-lg p-3">
        <summary className="cursor-pointer text-sm font-medium break-words">{work.title}</summary>
        <div className="grid gap-3 sm:grid-cols-2 mt-3">{REVIEW_FIELDS.map(field => <label key={field.key} className="field">{field.label}<textarea rows={3} maxLength={2000} value={notes[work.doi]?.[field.key] ?? ""} placeholder="Isi berdasarkan bukti artikel…" onChange={e => { const value = e.target.value; setNotes(previous => ({ ...previous, [work.doi]: { ...previous[work.doi], [field.key]: value } })); }} /></label>)}</div>
      </details>)}</div>
      <Button variant="outline" size="sm" className="mt-4" onClick={() => download("csv")}><Download className="size-4" /> Ekspor Research Matrix</Button>
    </details>}
    <AccountDialog open={auth} onOpenChange={setAuth} />
  </section>;
}
