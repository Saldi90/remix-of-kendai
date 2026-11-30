import { createFileRoute } from "@tanstack/react-router";
import { ChatWorkspace } from "@/components/kendai/chat-workspace";
import { metadata } from "@/lib/kendai";
export const Route = createFileRoute("/chat/$id")({
  head: () =>
    metadata(
      "Percakapan Akademik",
      "Percakapan pribadi bersama KendAI untuk mengembangkan gagasan dan karya akademik.",
    ),
  component: Chat,
});
function Chat() {
  const { id } = Route.useParams();
  return <ChatWorkspace key={id} id={id} />;
}
