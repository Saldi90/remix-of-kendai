import { describe,it,expect } from "vitest";
import { parseDataset,describeColumn,frequencies,histogram,safeCsv } from "./data-analysis";
import { buildAnalysisWorkbook } from "./analysis-workbook";
describe("Data Agent",()=>{
 it("parses quoted CSV, CRLF, BOM and empty cells",()=>{const data=parseDataset('\uFEFFname,value\r\n"A, B",1\r\nC,\r\n"D""E",3');expect(data.rows).toEqual([["A, B","1"],["C",""],['D"E',"3"]]);expect(()=>parseDataset("a,b\n1")).toThrow();});
 it("computes sample SD and excludes invalid observations",()=>{const data=parseDataset("x\n1\n2\n3\nbad");const s=describeColumn(data,0);expect(s.n).toBe(3);expect(s.invalid).toBe(1);expect(s.mean).toBe(2);expect(s.median).toBe(2);expect(s.sd).toBe(1);expect(histogram(s.values).reduce((a,r)=>a+r.value,0)).toBe(3);});
 it("handles decimal comma and categorical frequency",()=>{const data=parseDataset("x;y\n1,5;A\n2,5;A\n3,5;B",";");expect(describeColumn(data,0,"comma").mean).toBe(2.5);expect(frequencies(data,1).all[0]).toEqual({label:"A",value:2});});
 it("neutralizes CSV formulas and uses inline text cells in XLSX",()=>{expect(safeCsv([["=1+1", -2]])).toContain("'=1+1");const result=buildAnalysisWorkbook([["=1+1",2]],[["A",1]]);expect(new DataView(result.buffer).getUint32(0,true)).toBe(0x04034b50);const text=new TextDecoder().decode(result);expect(text).toContain('t="inlineStr"');expect(text).not.toContain("<f>");expect(text).toContain("xl/worksheets/sheet2.xml");});
});
