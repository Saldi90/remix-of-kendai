import { createFileRoute } from "@tanstack/react-router";
import { ChatWorkspace } from "@/components/kendai/chat-workspace";
import { metadata } from "@/lib/kendai";
export const Route = createFileRoute("/")({
  head: () =>
    metadata(
      "Ruang Kerja Akademik",
      "Ruang kerja KendAI untuk penelitian, pembelajaran, dan karya akademik dengan AI.",
    ),
  component: Index,
});
function Index() {
  return <ChatWorkspace />;
}
