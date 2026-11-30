import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MessageSquare, ArrowUpRight } from "lucide-react";
import { metadata } from "@/lib/kendai";
import { listConversations } from "@/lib/account.functions";
import { useAccount } from "@/components/kendai/account-context";
import { AccountDialog } from "@/components/kendai/account-dialog";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/history")({
  head: () =>
    metadata(
      "Riwayat Percakapan",
      "Buka kembali percakapan riset dan penulisan pribadi Anda di KendAI.",
    ),
  component: History,
});
function History() {
  const { user } = useAccount();
  const load = useServerFn(listConversations);
  const [open, setOpen] = useState(false);
  const { data, error } = useQuery({
    queryKey: ["conversations", user?.id],
    queryFn: () => load(),
    enabled: !!user,
  });
  return (
    <main className="workspace">
      <div className="page-heading">
        <span className="welcome-eyebrow">Workspace</span>
        <h1>Riwayat percakapan.</h1>
        <p>Ide yang tersimpan, siap dilanjutkan.</p>
      </div>
      {!user ? (
        <Button onClick={() => setOpen(true)}>Masuk untuk melihat riwayat</Button>
      ) : error ? (
        <p role="alert">Riwayat belum dapat dimuat.</p>
      ) : data?.length ? (
        <div className="divide-y border-y">
          {data.map((c) => (
            <Link
              key={c.id}
              to="/chat/$id"
              params={{ id: c.id }}
              className="flex items-center gap-4 py-5 text-sm hover:text-primary"
            >
              <MessageSquare className="size-4 text-primary" />
              <span className="flex-1">{c.title}</span>
              <span className="text-xs text-muted-foreground desktop-only">
                {new Date(c.updated_at).toLocaleDateString("id-ID")}
              </span>
              <ArrowUpRight className="size-4" />
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Belum ada percakapan. Mulai ide pertama Anda di AI Chat.
        </p>
      )}
      <AccountDialog open={open} onOpenChange={setOpen} />
    </main>
  );
}
