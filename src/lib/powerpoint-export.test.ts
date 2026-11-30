import { describe,it,expect } from "vitest";
import { extractSlides,buildPowerPoint } from "./powerpoint-export";
describe("editable PowerPoint export",()=>{
  const markdown="## Storyboard slide\n### Slide 1: A & B\n- Isi pertama\n- Isi kedua\n### Slide 2: Kesimpulan\n- Tinjau bukti\n## Catatan penyaji\n- Bukan konten slide";
  it("extracts only structured storyboard content",()=>{
    expect(extractSlides(markdown)).toEqual([{title:"A & B",bullets:["Isi pertama","Isi kedua"]},{title:"Kesimpulan",bullets:["Tinjau bukti"]}]);
    expect(extractSlides("## Catatan penyaji\n### Slide 1: Test\n- Text")).toEqual([]);
  });
  it("generates editable slide XML and linked OPC package",()=>{
    const bytes=buildPowerPoint(extractSlides(markdown));const view=new DataView(bytes.buffer);
    expect(view.getUint32(0,true)).toBe(0x04034b50);expect(view.getUint32(bytes.length-22,true)).toBe(0x06054b50);
    const content=new TextDecoder().decode(bytes);
    expect(content).toContain("ppt/slides/slide2.xml");expect(content).toContain("slideMaster1.xml");expect(content).toContain("A &amp; B");expect(content).toContain("<a:t>• Isi pertama</a:t>");expect(content).not.toContain("Bukan konten slide");
  });
  it("rejects empty or oversized decks",()=>{expect(()=>buildPowerPoint([])).toThrow();expect(()=>buildPowerPoint(Array.from({length:13},()=>({title:"test",bullets:["test"]})))).toThrow();});
});

it("exports selected theme colors in native slide XML",()=>{const deck=[{title:"Test",bullets:["Content"]}];const light=new TextDecoder().decode(buildPowerPoint(deck,"academic"));const violet=new TextDecoder().decode(buildPowerPoint(deck,"creative"));expect(light).toContain('val="172B4D"');expect(violet).toContain('val="312E81"');expect(light).not.toEqual(violet);});
