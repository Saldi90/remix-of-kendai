import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { modules, metadata } from "@/lib/kendai";
import { Button } from "@/components/ui/button";
import { ResearchWorkspace } from "@/components/kendai/research-workspace";
export const Route = createFileRoute("/modules/$module")({
  head: ({ params }) => {
    const m = modules.find((m) => m.id === params.module);
    return metadata(m?.name ?? "Modul KendAI", m?.description ?? "Ruang modul akademik KendAI.");
  },
  component: Module,
});
function Module() {
  const { module } = Route.useParams();
  const m = modules.find((m) => m.id === module);
  return (
    <main className="workspace">
      <Button asChild variant="ghost">
        <Link to="/modules">
          <ArrowLeft />
          Semua modul
        </Link>
      </Button>
      <section className="page-heading">
        <span className="welcome-eyebrow">{module === "research" ? "ACADEMIC RESEARCH · METADATA" : "COMING SOON"}</span>
        <h1>{m?.name ?? "Modul tidak ditemukan"}</h1>
        <p>{m?.subtitle ?? "Silakan pilih modul di AI Module Store."}</p>
        <p>{m?.description}</p>
      </section>
      {module === "research" ? <ResearchWorkspace /> : m && (
        <div className="border-t pt-6 max-w-xl space-y-5">
          <p className="text-sm text-muted-foreground leading-7">
            Modul ini belum diaktifkan. Tidak ada proses generasi atau pemotongan kredit yang
            dijalankan.
          </p>
          <Button asChild>
            <Link to="/">
              <MessageSquare />
              Buka AI Chat
            </Link>
          </Button>
        </div>
      )}
    </main>
  );
}
