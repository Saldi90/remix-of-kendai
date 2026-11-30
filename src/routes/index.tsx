import { createFileRoute } from "@tanstack/react-router";
import { ChatWorkspace } from "@/components/kendai/chat-workspace";
import { metadata, availableAgent } from "@/lib/kendai";
import type { Specialist } from "@/lib/agent-orchestrator";
export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { agent?: Specialist } => ({ agent: typeof search.agent === "string" ? availableAgent(search.agent) : undefined }),
  head: () =>
    metadata(
      "Ruang Kerja Akademik",
      "Ruang kerja KendAI untuk penelitian, pembelajaran, dan karya akademik dengan AI.",
    ),
  component: Index,
});
function Index() {
  const { agent } = Route.useSearch();
  return <ChatWorkspace initialMode={agent ?? "auto"} />;
}
