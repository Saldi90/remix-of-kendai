import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Bot, MessageSquare } from "lucide-react";
import { modules, metadata, availableAgent, agentCardStatus } from "@/lib/kendai";
import { Button } from "@/components/ui/button";
import { ResearchWorkspace } from "@/components/kendai/research-workspace";
import { DataWorkspace } from "@/components/kendai/data-workspace";
import { CreativeWorkspace } from "@/components/kendai/creative-workspace";
import { ProjectWorkspace } from "@/components/kendai/project-workspace";
import { KnowledgeWorkspace } from "@/components/kendai/knowledge-workspace";
import { RoleDashboard } from "@/components/kendai/role-dashboard";
export const Route = createFileRoute("/modules/$module")({
  head: ({ params }) => {
    const m = modules.find(m => m.id === params.module);
    if(params.module==="developer"||params.module==="dashboard")return metadata("Dashboard KendAI","Ruang kerja berdasarkan role akun.");
    if(params.module==="knowledge")return metadata("Perpustakaan dokumen","Academic Knowledge Base KendAI");
    return metadata(m?.name ?? "Agent KendAI", m?.description ?? "Ruang kerja agent akademik KendAI.");
  },
  component: Module,
});
function Module() {
  const { module } = Route.useParams();
  const m = modules.find(m => m.id === module);
  const agent = availableAgent(module);
  if(module==="developer"||module==="dashboard")return <RoleDashboard/>;
  if(module==="knowledge")return <main className="workspace"><Button asChild variant="ghost"><Link to="/modules"><ArrowLeft/> Semua agent</Link></Button><section className="page-heading"><span className="welcome-eyebrow">KendAI Workspace</span><h1>Perpustakaan dokumen</h1><p>Kelola kutipan, sumber dan bahan akademik.</p></section><KnowledgeWorkspace/></main>;
  return (
    <main className="workspace">
      <Button asChild variant="ghost"><Link to="/modules"><ArrowLeft /> Semua agent</Link></Button>
      <section className="page-heading">
        <span className="welcome-eyebrow">{m ? agentCardStatus(m.id) : "KendAI Agent Store"}</span>
        <h1>{m?.name ?? "Agent tidak ditemukan"}</h1><p>{m?.subtitle ?? "Silakan pilih agent di AI Agent Store."}</p><p>{m?.description}</p>
      </section>
      {module === "data" ? <DataWorkspace /> : agent ? (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <Button asChild><Link to="/" search={{ agent }}><Bot className="size-4" /> Buka agent</Link></Button>
            <p className="text-xs text-muted-foreground">GPT-4o Free · 1 kredit per permintaan tercatat · hasil perlu ditinjau.</p>
          </div>
          {module === "research" && <ResearchWorkspace />}
          {module === "studio" && <CreativeWorkspace />}
          {module === "personal" && <ProjectWorkspace />}
        </>
      ) : m ? (
        <div className="border-t pt-6 max-w-xl space-y-5">
          <p className="text-sm text-muted-foreground leading-7">Agent ini masih dalam pengembangan. Belum ada eksekusi khusus atau pemotongan kredit.</p>
          <Button asChild><Link to="/" search={{ agent: undefined }}><MessageSquare /> Buka ruang kerja</Link></Button>
        </div>
      ) : null}
    </main>
  );
}
