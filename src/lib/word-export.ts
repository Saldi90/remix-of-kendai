// Minimal uncompressed ZIP writer for the three OPC parts of a text-only Word document.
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
function zip(parts: { name: string; text: string }[]): Uint8Array<ArrayBuffer> {
  const locals: Uint8Array[] = [], directory: Uint8Array[] = [];
  let offset = 0;
  for (const part of parts) {
    const name = utf8.encode(part.name), data = utf8.encode(part.text), crc = crc32(data);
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
function xml(text: string): string {
  return Array.from(text).filter(char => {
    const code = char.codePointAt(0)!;
    return code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff);
  }).join("").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
export function buildWordDocument(markdown: string): Uint8Array<ArrayBuffer> {
  if (!markdown.trim() || markdown.length > 120000) throw new Error("Dokumen kosong atau terlalu panjang.");
  const paragraphs = markdown.split(/\r?\n/).map(line => {
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    const text = heading ? heading[2] : line;
    const runProperties = heading ? '<w:rPr><w:b/><w:sz w:val="' + (heading[1].length === 1 ? '32' : '26') + '"/></w:rPr>' : "";
    return '<w:p><w:r>' + runProperties + '<w:t xml:space="preserve">' + xml(text) + '</w:t></w:r></w:p>';
  }).join("");
  return zip([
    { name:"[Content_Types].xml",text:declaration+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
    { name:"_rels/.rels",text:declaration+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
    { name:"word/document.xml",text:declaration+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+paragraphs+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>' },
  ]);
}
export function downloadWordDocument(markdown: string) {
  const bytes = buildWordDocument(markdown);
  const url = URL.createObjectURL(new Blob([bytes], {type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}));
  const link = document.createElement("a");
  link.href=url; link.download="kendai-draf.docx";
  try { link.click(); } finally { setTimeout(()=>URL.revokeObjectURL(url),1000); }
}
