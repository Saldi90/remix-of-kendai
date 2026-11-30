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
] as const;
export function canUseChatModel(model: string): boolean {
  return model === FREE_CHAT_MODEL;
}
