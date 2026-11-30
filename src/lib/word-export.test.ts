import { describe,it,expect } from "vitest";
import { buildWordDocument } from "./word-export";
describe("editable Word export",()=>{
  it("creates an OPC zip with XML-escaped editable text",()=>{
    const bytes=buildWordDocument("## Judul\nA & B < C — penelitian");
    const view=new DataView(bytes.buffer);
    expect(view.getUint32(0,true)).toBe(0x04034b50);
    expect(view.getUint32(bytes.length-22,true)).toBe(0x06054b50);
    expect(view.getUint16(bytes.length-12,true)).toBe(3);
    const content=new TextDecoder().decode(bytes);
    expect(content).toContain("[Content_Types].xml");
    expect(content).toContain("word/document.xml");
    expect(content).toContain("A &amp; B &lt; C");
    expect(content).toContain("<w:b/>");
  });
  it("rejects empty or excessive text",()=>{
    expect(()=>buildWordDocument("")).toThrow();
    expect(()=>buildWordDocument("a".repeat(120001))).toThrow();
  });
});
