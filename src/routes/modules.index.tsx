import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Grid2X2 } from "lucide-react";
import { ModuleGrid } from "@/components/kendai/module-grid";
import { metadata } from "@/lib/kendai";
export const Route = createFileRoute("/modules/")({
  head: () =>
    metadata(
      "AI Agent Store",
      "Jelajahi agent riset, penulisan ilmiah, pendidikan, presentasi, dan kreativitas KendAI.",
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
          AI Agent Store<span className="text-primary">.</span>
        </h1>
        <p>Pilih agent spesialis untuk pekerjaan akademik Anda.</p>
      </div>
      <label className="field mb-6">
        <span className="sr-only">Cari agent</span>
        <input
          placeholder="Cari agent, kategori, atau kebutuhan Anda…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      <ModuleGrid filter={filter} />
      <p className="composer-note mt-7">
        Research Agent menyediakan metadata Crossref dan OpenAlex (API key diperlukan untuk OpenAlex). Data Agent menghitung statistik CSV/XLSX secara lokal. Agent draf dan presentasi menggunakan GPT-4o sesuai kuota. Agent Coming Soon belum dapat menjalankan tugas khusus.
      </p>
    </main>
  );
}
