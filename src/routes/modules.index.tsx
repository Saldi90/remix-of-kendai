import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Grid2X2, Search } from "lucide-react";
import { ModuleGrid } from "@/components/kendai/module-grid";
import { metadata } from "@/lib/kendai";
export const Route = createFileRoute("/modules/")({
  head: () =>
    metadata(
      "AI Module Store",
      "Jelajahi modul riset, penulisan ilmiah, pendidikan, presentasi, dan kreativitas KendAI.",
    ),
  component: Modules,
});
function Modules() {
  const [filter, setFilter] = useState("");
  return (
    <main className="workspace">
      <div className="page-heading">
        <span className="welcome-eyebrow">
          <Grid2X2 className="size-3" />
          KendAI Ecosystem
        </span>
        <h1>
          AI Module Store<span className="text-primary">.</span>
        </h1>
        <p>Temukan ruang bagi ide, riset, dan karya Anda.</p>
      </div>
      <label className="field mb-6">
        <span className="sr-only">Cari modul</span>
        <input
          placeholder="Cari modul, kategori, atau kebutuhan Anda…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      <ModuleGrid filter={filter} />
      <p className="composer-note mt-7">
        Deep Research menyediakan pencarian metadata Crossref dan OpenAlex (memerlukan konfigurasi API). Modul khusus lainnya masih dalam pengembangan.
      </p>
    </main>
  );
}
