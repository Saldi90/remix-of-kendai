import { describe,it,expect } from "vitest";
import { parseDataset } from "./data-analysis";
import { reliabilityAnalysis,normalityAnalysis,spearmanAnalysis,mannWhitneyAnalysis,wilcoxonAnalysis,type AnalysisResult } from "./advanced-analysis";
const get=(r:AnalysisResult,k:string)=>r.rows.find(row=>row[0]===k)?.[1];
describe("research statistics",()=>{
 it("computes raw alpha and corrected item-total correlation",()=>{
  const r=reliabilityAnalysis(parseDataset("a,b,c\n1,2,1\n2,2,3\n3,4,3\n4,3,5\n5,5,4"),[0,1,2],"dot");
  expect(get(r,"Cronbach's Alpha")).toBeCloseTo(0.8924050632911391,10);
  expect(get(r,"Corrected item-total r · a")).toBeCloseTo(0.9847982464479191,10);
 });
 it("matches SciPy Jarque-Bera and suppresses small-sample p",()=>{
  const r=normalityAnalysis(parseDataset("x\n"+Array.from({length:20},(_,i)=>i+1).join("\n")),0,"dot");
  expect(get(r,"Jarque–Bera")).toBeCloseTo(1.2120602257523512,10);expect(r.p).toBeCloseTo(0.54551219797069,10);
  expect(normalityAnalysis(parseDataset("x\n1\n2\n3"),0,"dot").p).toBeNull();
 });
 it("matches Spearman reference",()=>{
  const y=[1,3,2,4,5,7,6,8,10,9];
  const r=spearmanAnalysis(parseDataset("x,y\n"+y.map((v,i)=>(i+1)+","+v).join("\n")),0,1,"dot");
  expect(get(r,"Spearman rho")).toBeCloseTo(0.9636363636363635,10);expect(r.p).toBeCloseTo(7.3209748095299185e-6,11);
 });
 it("matches asymptotic Mann-Whitney and Wilcoxon with continuity correction",()=>{
  const a=Array.from({length:10},(_,i)=>"A,"+(i+1)),b=Array.from({length:10},(_,i)=>"B,"+(i+4));
  const mw=mannWhitneyAnalysis(parseDataset("g,v\n"+[...a,...b].join("\n")),0,1,"A","B","dot");
  expect(get(mw,"U A")).toBe(24.5);expect(mw.p).toBeCloseTo(0.05811687556969589,6);
  const d=[1,2,-3,4,5,-6,7,8,9,-10,11,12];
  const w=wilcoxonAnalysis(parseDataset("a,b\n"+d.map(v=>"0,"+v).join("\n")),0,1,"dot");
  expect(get(w,"W minimum")).toBe(19);expect(w.p).toBeCloseTo(0.12608955395259033,6);
 });
});
