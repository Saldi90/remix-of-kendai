// Minimal uncompressed ZIP writer for text and binary Office package parts.
// No HTML, remote assets, macros, external relationships or third-party network calls.
const utf8 = new TextEncoder();
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.length; }
  return result;
}
export function zip(parts: { name: string; text: string | Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const locals: Uint8Array[] = [], directory: Uint8Array[] = [];
  let offset = 0;
  for (const part of parts) {
    const name = utf8.encode(part.name), data = typeof part.text === "string" ? utf8.encode(part.text) : part.text, crc = crc32(data);
    const local = new Uint8Array(30), l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true); l.setUint16(4,20,true); l.setUint16(6,0x800,true);
    l.setUint16(12,33,true); l.setUint32(14,crc,true); l.setUint32(18,data.length,true);
    l.setUint32(22,data.length,true); l.setUint16(26,name.length,true);
    locals.push(local,name,data);
    const central = new Uint8Array(46), c = new DataView(central.buffer);
    c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true);
    c.setUint16(8,0x800,true); c.setUint16(14,33,true); c.setUint32(16,crc,true);
    c.setUint32(20,data.length,true); c.setUint32(24,data.length,true); c.setUint16(28,name.length,true);
    c.setUint32(42,offset,true); directory.push(central,name);
    offset += local.length + name.length + data.length;
  }
  const central = concat(directory), end = new Uint8Array(22), e = new DataView(end.buffer);
  e.setUint32(0,0x06054b50,true); e.setUint16(8,parts.length,true); e.setUint16(10,parts.length,true);
  e.setUint32(12,central.length,true); e.setUint32(16,offset,true);
  return concat([...locals,central,end]);
}
export function xml(text: string): string {
  return Array.from(text).filter(char => {
    const code = char.codePointAt(0)!;
    return code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff);
  }).join("").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
export const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
