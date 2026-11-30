import type { ChatDocument } from "./chat-documents";
import type { AgentMode } from "./agent-orchestrator";
import type { PptThemeId } from "./agent-templates";
type PendingPrompt = { userId: string; conversationId: string; text: string; document?: ChatDocument; agentTopic?: string; agentMode?: AgentMode; pptTheme?: PptThemeId; model?: string; expires: number };
let pending: PendingPrompt | undefined;
export function stagePrompt(userId: string, conversationId: string, text: string, document?: ChatDocument, agentTopic?: string, agentMode?: AgentMode, pptTheme?: PptThemeId, model?: string) {
  pending = { userId, conversationId, text, document, agentTopic, agentMode, pptTheme, model, expires: Date.now() + 60_000 };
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
