// @vitest-environment jsdom
import { describe,it,expect } from "vitest";
import { buildAnalysisWorkbook } from "./analysis-workbook";
import { openExcel } from "./excel-import";
import { zip } from "./office-package";
function mockFile(bytes:Uint8Array,name="test.xlsx"){return {name,size:bytes.length,arrayBuffer:async()=>bytes.slice().buffer} as File;}
describe("local XLSX import",()=>{
 it("reads native stored workbook and selects worksheets",async()=>{
  const book=await openExcel(mockFile(buildAnalysisWorkbook([["Label","Value"],["=1+1",2]],[["Group","Count"],["A",4]])));
  expect(book.sheets.map(s=>s.name)).toEqual(["Ringkasan","Distribusi"]);
  const a=await book.readSheet(0);expect(a.data.rows).toEqual([["=1+1","2"]]);expect(a.formulas).toBe(0);
  expect((await book.readSheet(1)).data.rows).toEqual([["A","4"]]);
 });
 it("rejects a non-workbook ZIP",async()=>{await expect(openExcel(mockFile(zip([{name:"test.xml",text:"<test/>"}])))).rejects.toThrow();});
});
