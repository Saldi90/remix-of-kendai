import { ArrowUpRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { modules } from "@/lib/kendai";
export function ModuleGrid({ filter = "" }: { filter?: string }) {
  return (
    <div className="module-grid">
      {modules
        .filter((m) =>
          (m.name + " " + m.description + " " + m.category)
            .toLowerCase()
            .includes(filter.toLowerCase()),
        )
        .map((m) => (
          <article className="module-tile" data-tone={m.tone} key={m.id}>
            <div className="module-top">
              <span className="module-icon">
                <m.icon className="size-4" />
              </span>
              <span className="module-badge">{m.id === "research" ? "RESEARCH" : "COMING SOON"}</span>
            </div>
            <h3>{m.name}</h3>
            <p>{m.description}</p>
            <ArrowUpRight className="module-arrow size-4" />
            <Link
              to="/modules/$module"
              params={{ module: m.id }}
              className="module-link"
              aria-label={`Lihat ${m.name}`}
            />
          </article>
        ))}
    </div>
  );
}
