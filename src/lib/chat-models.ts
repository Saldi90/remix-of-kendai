// Public model catalog; only the free model is currently authorized on the server.
export const FREE_CHAT_MODEL = "gpt-4o" as const;
export const CHAT_MODELS = [
  { id: FREE_CHAT_MODEL, label: "GPT-4o", tier: "Free" },
  { id: "openai/gpt-5-mini", label: "GPT-5 Mini", tier: "Premium" },
  { id: "openai/gpt-5.4", label: "GPT-5.4", tier: "Premium" },
  { id: "openai/gpt-5.5", label: "GPT-5.5", tier: "Premium" },
  { id: "openai/gpt-6-astra", label: "GPT-6 Astra", tier: "Premium" },
  { id: "google/gemini-3.5-flash", label: "Gemini 3.5 Flash", tier: "Premium" },
  { id: "google/gemini-3.1-pro-preview", label: "Gemini 3.1 Pro", tier: "Premium" },
  // Catalog placeholders until provider credentials and paid entitlements are implemented.
  { id: "anthropic/claude-sonnet", label: "Claude Sonnet", tier: "Premium" },
  { id: "anthropic/claude-opus", label: "Claude Opus", tier: "Premium" },
  { id: "anthropic/claude-haiku", label: "Claude Haiku", tier: "Premium" },
  { id: "deepseek/deepseek-chat", label: "DeepSeek Chat", tier: "Premium" },
  { id: "deepseek/deepseek-reasoner", label: "DeepSeek Reasoner", tier: "Premium" },
  { id: "xai/grok", label: "Grok", tier: "Premium" },
  { id: "moonshot/kimi", label: "Kimi · Moonshot AI", tier: "Premium" },
  { id: "microsoft/phi", label: "Phi · Microsoft", tier: "Premium" },
  { id: "zai/glm", label: "GLM · Z.ai", tier: "Premium" },
  { id: "perplexity/sonar", label: "Perplexity Sonar", tier: "Premium" },
] as const;
export function canUseChatModel(model: string): boolean {
  return model === FREE_CHAT_MODEL;
}
