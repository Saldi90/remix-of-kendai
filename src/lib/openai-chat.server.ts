import type { AITransport } from "./ai-config.server";
import { documentMime, validChatDocument, type ChatDocument } from "./chat-documents";

type ChatInput = {
  instructions: string;
  max_output_tokens: number;
  input: { role: "user" | "assistant"; content: string }[];
  document?: ChatDocument;
};
type StreamEvent =
  | { type: "response.output_text.delta" | "response.refusal.delta"; delta: string }
  | { type: "response.completed" | "response.incomplete" | "response.failed" };

export async function* streamFreeChat(
  transport: AITransport,
  input: ChatInput,
  options: { signal: AbortSignal },
): AsyncGenerator<StreamEvent> {
  // The server chooses the actual model. Never substitute a premium model or expose the API key.
  const { document, ...payload } = input;
  const last = payload.input.at(-1);
  if (document && (!validChatDocument(document) || last?.role !== "user")) throw new Error("Invalid document input");
  const modelInput = document && last ? [
    ...payload.input.slice(0, -1),
    { role: "user" as const, content: [
      { type: "input_file", filename: document.filename, file_data: `data:${documentMime(document.filename)};base64,${document.base64}` },
      { type: "input_text", text: last.content },
    ] },
  ] : payload.input;
  const response = await fetch(transport.endpoint, {
    redirect: "error",
    method: "POST",
    headers: { Authorization: `Bearer ${transport.apiKey}`, "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(transport.protocol==="chat_completions"?{model:transport.model,messages:[{role:"system",content:payload.instructions},...payload.input],max_tokens:payload.max_output_tokens,stream:true}:{...payload,input:modelInput,model:transport.model,stream:true,store:false}),
    signal: options.signal,
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => {});
    throw new Error("OpenAI provider unavailable");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  function parse(frame: string): StreamEvent[] {
    const data = frame.split(/\r?\n/).filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart()).join("\n");
    if (!data || data === "[DONE]") return [];
    const event = JSON.parse(data);
    if(transport.protocol==="chat_completions"){
      if(event.error)throw Error("Provider stream failed");
      const c=event.choices?.[0],events:StreamEvent[]=[];
      if(typeof c?.delta?.content==="string"&&c.delta.content)events.push({type:"response.output_text.delta",delta:c.delta.content});
      if(c?.finish_reason)events.push({type:c.finish_reason==="stop"?"response.completed":"response.incomplete"});
      return events;
    }
    if ((event.type === "response.output_text.delta" || event.type === "response.refusal.delta") && typeof event.delta === "string") {
      return [{ type: event.type, delta: event.delta }];
    }
    if (event.type === "response.completed" || event.type === "response.incomplete" || event.type === "response.failed") return [{ type: event.type }];
    if (event.type === "error") throw new Error("OpenAI stream failed");
    return [];
  }
  try {
    while (true) {
      const chunk = await reader.read();
      buffer += chunk.done ? decoder.decode() : decoder.decode(chunk.value, { stream: true });
      if(buffer.length>2_000_000)throw Error("Provider stream frame too large");
      let boundary = /\r?\n\r?\n/.exec(buffer);
      while (boundary) {
        const events = parse(buffer.slice(0, boundary.index));
        buffer = buffer.slice(boundary.index + boundary[0].length);
        for(const event of events)yield event;
        boundary = /\r?\n\r?\n/.exec(buffer);
      }
      if (chunk.done) {
        if (buffer.trim()) {
          const events = parse(buffer);
          for(const event of events)yield event;
        }
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
