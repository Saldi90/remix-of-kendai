import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MessageSquare, ArrowUpRight, Search, Pencil } from "lucide-react";
import { metadata } from "@/lib/kendai";
import { listConversations } from "@/lib/account.functions";
import { renameConversation } from "@/lib/chat.functions";
import { useAccount } from "@/components/kendai/account-context";
import { AccountDialog } from "@/components/kendai/account-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
export const Route = createFileRoute("/history")({
  head: () => metadata("Riwayat Percakapan", "Buka kembali percakapan riset dan penulisan pribadi Anda di KendAI."),
  component: History,
});
function History() {
  const { user, ready } = useAccount();
  const load = useServerFn(listConversations);
  const rename = useServerFn(renameConversation);
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ["conversations", user?.id], queryFn: () => load(), enabled: !!user,
  });
  const matches = data?.filter(c => c.title.toLocaleLowerCase("id-ID").includes(search.trim().toLocaleLowerCase("id-ID"))) ?? [];
  async function saveTitle() {
    if (!editing || !user || busy || !editing.title.trim()) return;
    setBusy(true);
    try {
      const result = await rename({ data: { id: editing.id, title: editing.title } });
      await client.invalidateQueries({ queryKey: ["conversations", user.id] });
      await client.invalidateQueries({ queryKey: ["conversation", result.id, user.id] });
      setEditing(null);
      toast.success("Judul percakapan diperbarui.");
    } catch {
      toast.error("Judul belum berhasil disimpan.");
    } finally { setBusy(false); }
  }
  return (
    <main className="workspace">
      <div className="page-heading">
        <span className="welcome-eyebrow">Workspace</span>
        <h1>Riwayat percakapan.</h1>
        <p>Ide yang tersimpan, siap dilanjutkan.</p>
      </div>
      {!ready ? <p role="status">Memuat akun…</p> : !user ? (
        <Button onClick={() => setOpen(true)}>Masuk untuk melihat riwayat</Button>
      ) : error ? (
        <div className="space-y-3"><p role="alert">Riwayat belum dapat dimuat.</p><Button variant="outline" onClick={() => void refetch()}>Coba lagi</Button></div>
      ) : isPending ? <p role="status">Memuat riwayat…</p> : data?.length ? (
        <>
          <label className="flex items-center gap-2 mb-4"><Search className="size-4 text-muted-foreground" aria-hidden="true" />
            <Input aria-label="Cari riwayat percakapan" placeholder="Cari judul percakapan…" value={search} onChange={e => setSearch(e.target.value)} />
          </label>
          <div className="divide-y border-y">
            {matches.map(c => (
              <div key={c.id} className="flex items-center gap-2 py-3">
                <Link to="/chat/$id" params={{ id: c.id }} className="flex min-w-0 flex-1 items-center gap-3 py-2 text-sm hover:text-primary">
                  <MessageSquare className="size-4 text-primary shrink-0" />
                  <span className="flex-1 truncate">{c.title}</span>
                  <span className="text-xs text-muted-foreground desktop-only">{new Date(c.updated_at).toLocaleDateString("id-ID")}</span>
                  <ArrowUpRight className="size-4 shrink-0" />
                </Link>
                <Button variant="ghost" size="icon-sm" aria-label={`Ubah judul ${c.title}`} onClick={() => setEditing({ id: c.id, title: c.title })}><Pencil className="size-4" /></Button>
              </div>
            ))}
          </div>
          {!matches.length && <p className="py-4 text-sm text-muted-foreground">Tidak ada judul yang sesuai.</p>}
        </>
      ) : <p className="text-sm text-muted-foreground">Belum ada percakapan. Mulai ide pertama Anda di AI Chat.</p>}
      <Dialog open={!!editing && !!user} onOpenChange={value => { if (!value && !busy) setEditing(null); }}>
        <DialogContent>
          <DialogTitle>Ubah judul percakapan</DialogTitle>
          <DialogDescription>Judul baru hanya mengubah nama riwayat, bukan isi percakapan.</DialogDescription>
          <form className="space-y-3" onSubmit={e => { e.preventDefault(); void saveTitle(); }}>
            <Input aria-label="Judul baru" value={editing?.title ?? ""} maxLength={100} required disabled={busy} onChange={e => setEditing(current => current ? { ...current, title: e.target.value } : null)} />
            <Button type="submit" disabled={busy || !editing?.title.trim()}>{busy ? "Menyimpan…" : "Simpan judul"}</Button>
          </form>
        </DialogContent>
      </Dialog>
      <AccountDialog open={open} onOpenChange={setOpen} />
    </main>
  );
}
