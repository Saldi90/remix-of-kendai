import { ArrowUpRight, Bot } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { modules, availableAgent, agentCardStatus } from "@/lib/kendai";
export function ModuleGrid({ filter = "" }: { filter?: string }) {
  const items = modules.filter(m => (m.name + " " + m.description + " " + m.category).toLowerCase().includes(filter.toLowerCase()));
  return (
    <div className="module-grid">
      {!items.length && <p className="text-sm text-muted-foreground col-span-full">Tidak ada agent yang cocok.</p>}
      {items.map(m => {
        const agent = availableAgent(m.id);
        return (
          <article className="module-tile agent-tile" data-tone={m.tone} data-available={!!agent || m.id === "data"} key={m.id}>
            <div className="module-top">
              <span className="module-icon"><m.icon className="size-4" /></span>
              <div className="flex items-center gap-1">
                <Bot className="size-3 agent-card-bot" aria-hidden="true" />
                <span className="module-badge">{agentCardStatus(m.id)}</span>
              </div>
            </div>
            <h3>{m.name}</h3><p>{m.description}</p>
            <span className="agent-card-action">{m.id === "data" ? "Buka analisis" : agent ? m.id === "research" ? "Buka riset" : m.id === "studio" ? "Buka editor" : m.id === "personal" ? "Buka proyek" : "Buka agent" : "Lihat rencana"}</span>
            <ArrowUpRight className="module-arrow size-4" aria-hidden="true" />
            {agent && !["research","studio","personal"].includes(m.id) ? (
              <Link to="/" search={{ agent }} className="module-link" aria-label={`Buka ${m.name}`} />
            ) : (
              <Link to="/modules/$module" params={{ module: m.id }} className="module-link" aria-label={`Lihat ${m.name}`} />
            )}
          </article>
        );
      })}
    </div>
  );
}
