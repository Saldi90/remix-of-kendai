import { describe,it,expect } from "vitest";
import { extractSlides,buildPowerPoint } from "./powerpoint-export";
import { parseChartRows } from "./slide-visuals";
import { automaticVisuals, chartFromUserTask } from "./auto-slide-visuals";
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

it("accepts only explicit numeric values and renders editable bars with source",()=>{
  const rows=parseChartRows("A;10\nB;20,5");
  expect(rows[1].value).toBe(20.5);
  expect(()=>parseChartRows("A;-1\nB;2")).toThrow();
  const text=new TextDecoder().decode(buildPowerPoint([{title:"Data",bullets:["Review"]}],"academic",{0:{kind:"chart",rows,source:"Data pengguna 2026",unit:"orang"}}));
  expect(text).toContain("Data pengguna 2026");expect(text).toContain("20.5");expect(text).toContain('name="Accent"');
});
it("rejects unsourced charts",()=>{expect(()=>buildPowerPoint([{title:"Data",bullets:["Review"]}],"kendai",{0:{kind:"chart",rows:[{label:"A",value:1},{label:"B",value:2}],source:"",unit:""}})).toThrow();});

it("selects visual hints and avoids fabricated data",()=>{
 const slides=extractSlides("## Storyboard slide\n### Slide 1: AI\n- Teknologi pembelajaran\nVisual: technology\n### Slide 2: Metode\n- Kumpulkan\n- Analisis\nVisual: diagram\n### Slide 3: Data\n- Hasil\nVisual: chart");
 expect(slides[0].visualHint).toBe("technology");
 const visuals=automaticVisuals(slides);
 expect(visuals[0].kind).toBe("illustration");expect(visuals[1].kind).toBe("diagram");expect(visuals[2].kind).toBe("illustration");
 const actual=automaticVisuals(slides,"Data grafik:\nA;10\nB;20\nSumber: Data pengguna");
 expect(actual[2].kind).toBe("chart");
 expect(chartFromUserTask("Data grafik:\nA;10\nB;20")).toBeUndefined();
 const bytes=buildPowerPoint(slides,"kendai",visuals);
 expect(new TextDecoder().decode(bytes)).toContain("Concept illustration");
});

it("exports line, pie, transitions and animation markup",()=>{
 const slides=[{title:"Data",bullets:["Bukti"]}];
 const base={kind:"chart" as const,rows:[{label:"A",value:10},{label:"B",value:20}],source:"Data pengguna",unit:"orang"};
 const line=new TextDecoder().decode(buildPowerPoint(slides,"kendai",{0:{...base,chartType:"line"}},{transition:"fade",animateContent:true}));
 expect(line).toContain('name="Data line"');expect(line).toContain("<p:fade/>");expect(line).toContain("<p:animEffect");
 const pie=new TextDecoder().decode(buildPowerPoint(slides,"kendai",{0:{...base,chartType:"pie"}}));
 expect(pie).toContain("Pie sector");expect(pie).toContain("33.3%");
 expect(()=>buildPowerPoint(slides,"kendai",{0:{...base,chartType:"pie",rows:[{label:"A",value:0},{label:"B",value:0}]}})).toThrow();
});
