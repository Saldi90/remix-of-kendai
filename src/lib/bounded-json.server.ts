// Bound request bodies before JSON parsing, including requests without Content-Length.
export async function readBoundedJson(request: Request, maxBytes: number): Promise<unknown> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) throw new RangeError("Body too large");
  if (!request.body) throw new SyntaxError("No body");
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let json = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length > maxBytes) throw new RangeError("Body too large");
      json += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(json + decoder.decode());
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
