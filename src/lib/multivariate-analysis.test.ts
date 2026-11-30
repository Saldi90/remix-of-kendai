import { describe,it,expect } from "vitest";
import { parseDataset } from "./data-analysis";
import { kruskalAnalysis,chiSquareAnalysis,correlationMatrix,chiSquareTail,type AnalysisResult } from "./advanced-analysis";
const get=(r:AnalysisResult,k:string)=>r.rows.find(row=>row[0]===k)?.[1];
describe("multivariate research statistics",()=>{
 it("matches SciPy Kruskal–Wallis with ties",()=>{
 const rows=["A","B","C"].flatMap((g,i)=>Array.from({length:5},(_,j)=>g+","+(1+i*3+j)));
 const r=kruskalAnalysis(parseDataset("g,v\n"+rows.join("\n")),0,1,"dot");
 expect(get(r,"H")).toBeCloseTo(10.656115107913667,10);
 expect(r.p).toBeCloseTo(0.004853488501369138,10);
 });
 it("matches Pearson chi-square without continuity correction",()=>{
 const rows=[["A","X",20],["A","Y",10],["B","X",10],["B","Y",20]] as const;
 const d=parseDataset("a,b\n"+rows.flatMap(([a,b,n])=>Array(n).fill(a+","+b)).join("\n"));
 const r=chiSquareAnalysis(d,0,1);
 expect(get(r,"Chi-square")).toBeCloseTo(6.666666666666667,10);expect(r.p).toBeCloseTo(0.009823274507519235,10);
 expect(get(r,"Cramér's V")).toBeCloseTo(1/3,10);
 expect(chiSquareAnalysis(parseDataset("a,b\nA,X\nA,Y\nB,X\nB,Y"),0,1).p).toBeNull();
 expect(chiSquareTail(0,2)).toBe(1);
 });
 it("uses complete cases and preserves undefined constant correlations",()=>{
 const r=correlationMatrix(parseDataset("a,b,c\n1,3,7\n2,2,7\n3,1,7\n4,,7"),[0,1,2],"dot");
 expect(r.excluded).toBe(1);expect(r.matrix?.values[0][1]).toBeCloseTo(-1,12);expect(r.matrix?.values[2][2]).toBeNull();
 });
});
