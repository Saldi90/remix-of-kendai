import { describe, it, expect } from "vitest";
import { documentMime, validChatDocument, documentMessage, MAX_DOCUMENT_BYTES } from "./chat-documents";
describe("document attachments", () => {
  it("accepts supported files with basic signatures", () => {
    expect(validChatDocument({filename:"paper.pdf",base64:btoa("%PDF-1.7")})).toBe(true);
    expect(validChatDocument({filename:"paper.docx",base64:btoa("PK\u0003\u0004data")})).toBe(true);
    expect(validChatDocument({filename:"notes.txt",base64:btoa("hello")})).toBe(true);
  });
  it("rejects disguised and invalid files", () => {
    expect(documentMime("../paper.pdf")).toBeUndefined();
    expect(documentMime("virus.exe")).toBeUndefined();
    expect(validChatDocument({filename:"paper.pdf",base64:btoa("not a pdf")})).toBe(false);
    expect(validChatDocument({filename:"notes.txt",base64:"!!!!"})).toBe(false);
    expect(validChatDocument({filename:"notes.txt",base64:btoa("a".repeat(MAX_DOCUMENT_BYTES+1))})).toBe(false);
  });
  it("stores only attachment name and prompt", () => {
    const result = documentMessage("ringkas", {filename:"paper.pdf",base64:"secret"});
    expect(result).toContain("paper.pdf");
    expect(result).not.toContain("secret");
  });
});
