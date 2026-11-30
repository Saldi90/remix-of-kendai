import { FREE_CHAT_MODEL } from "./chat-models";

type ChatInput = {
  instructions: string;
  max_output_tokens: number;
  input: { role: "user" | "assistant"; content: string }[];
};
type StreamEvent =
  | { type: "response.output_text.delta" | "response.refusal.delta"; delta: string }
  | { type: "response.completed" | "response.incomplete" | "response.failed" };

export async function* streamFreeChat(
  apiKey: string,
  input: ChatInput,
  options: { signal: AbortSignal },
): AsyncGenerator<StreamEvent> {
  // The server chooses the actual model. Never substitute a premium model or expose the API key.
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ ...input, model: FREE_CHAT_MODEL, stream: true, store: false }),
    signal: options.signal,
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => {});
    throw new Error("OpenAI provider unavailable");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  function parse(frame: string): StreamEvent | null {
    const data = frame.split(/\r?\n/).filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart()).join("\n");
    if (!data || data === "[DONE]") return null;
    const event = JSON.parse(data);
    if ((event.type === "response.output_text.delta" || event.type === "response.refusal.delta") && typeof event.delta === "string") {
      return { type: event.type, delta: event.delta };
    }
    if (event.type === "response.completed" || event.type === "response.incomplete" || event.type === "response.failed") return { type: event.type };
    if (event.type === "error") throw new Error("OpenAI stream failed");
    return null;
  }
  try {
    while (true) {
      const chunk = await reader.read();
      buffer += chunk.done ? decoder.decode() : decoder.decode(chunk.value, { stream: true });
      let boundary = /\r?\n\r?\n/.exec(buffer);
      while (boundary) {
        const event = parse(buffer.slice(0, boundary.index));
        buffer = buffer.slice(boundary.index + boundary[0].length);
        if (event) yield event;
        boundary = /\r?\n\r?\n/.exec(buffer);
      }
      if (chunk.done) {
        if (buffer.trim()) {
          const event = parse(buffer);
          if (event) yield event;
        }
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
