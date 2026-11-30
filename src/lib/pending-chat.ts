import type { ChatDocument } from "./chat-documents";
type PendingPrompt = { userId: string; conversationId: string; text: string; document?: ChatDocument; agentTopic?: string; expires: number };
let pending: PendingPrompt | undefined;
export function stagePrompt(userId: string, conversationId: string, text: string, document?: ChatDocument, agentTopic?: string) {
  pending = { userId, conversationId, text, document, agentTopic, expires: Date.now() + 60_000 };
}
export function takePrompt(userId: string, conversationId: string) {
  const value = pending;
  if (!value) return undefined;
  if (value.expires < Date.now() || value.userId !== userId) { pending = undefined; return undefined; }
  if (value.conversationId !== conversationId) return undefined;
  pending = undefined;
  return value;
}
export function clearStagedPrompt() { pending = undefined; }
