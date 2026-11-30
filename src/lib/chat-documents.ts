export const MAX_DOCUMENT_BYTES = 2 * 1024 * 1024;
export const MAX_DOCUMENT_BASE64 = 4 * Math.ceil(MAX_DOCUMENT_BYTES / 3);
export const DOCUMENT_MIME = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
} as const;
export const DOCUMENT_ACCEPT = ".pdf,.docx,.txt,.md,.csv";
export type ChatDocument = { filename: string; base64: string };
export function documentMime(filename: string) {
  if (!filename || filename.length > 160 || /[\\/\u0000-\u001f\u007f]/.test(filename)) return undefined;
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  return Object.prototype.hasOwnProperty.call(DOCUMENT_MIME, ext) ? DOCUMENT_MIME[ext as keyof typeof DOCUMENT_MIME] : undefined;
}
export function validChatDocument(doc: ChatDocument): boolean {
  const mime = documentMime(doc.filename);
  if (!mime || !doc.base64 || doc.base64.length > MAX_DOCUMENT_BASE64 || doc.base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(doc.base64)) return false;
  const bytes = doc.base64.length / 4 * 3 - (doc.base64.endsWith("==") ? 2 : doc.base64.endsWith("=") ? 1 : 0);
  if (bytes <= 0 || bytes > MAX_DOCUMENT_BYTES) return false;
  // Format signatures are basic sanity checks, not malware scanning.
  try {
    const head = atob(doc.base64.slice(0, 12));
    if (mime === DOCUMENT_MIME.pdf) return head.startsWith("%PDF-");
    if (mime === DOCUMENT_MIME.docx) return head.startsWith("PK\u0003\u0004");
    return !head.includes("\u0000");
  } catch { return false; }
}
export function documentMessage(prompt: string, doc?: ChatDocument): string {
  return doc ? "[Lampiran pada pesan ini: " + doc.filename + "]\n" + prompt : prompt;
}
