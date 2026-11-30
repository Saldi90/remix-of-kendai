import { describe, expect, it } from "vitest";
import { CHAT_MODELS, FREE_CHAT_MODEL, canUseChatModel } from "./chat-models";
describe("free model policy", () => {
  it("allows only GPT-4o", () => {
    expect(FREE_CHAT_MODEL).toBe("gpt-4o");
    expect(CHAT_MODELS.filter(model => model.tier === "Free").map(model => model.id)).toEqual([FREE_CHAT_MODEL]);
    for (const model of CHAT_MODELS) expect(canUseChatModel(model.id)).toBe(model.tier === "Free");
    expect(canUseChatModel("unknown")).toBe(false);
    expect(canUseChatModel("openai/gpt-6-astra")).toBe(false);
  });
});
