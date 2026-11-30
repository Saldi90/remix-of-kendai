import { describe,it,expect } from "vitest";
import { parseDataset } from "./data-analysis";
import { linearAnalysis,pairedAnalysis,welchAnalysis,tTwoSided } from "./advanced-analysis";
describe("advanced statistical analysis",()=>{
 const d=parseDataset("x,y\n1,2\n2,1\n3,4\n4,3\n5,6\n6,");
 const metric=(r:ReturnType<typeof linearAnalysis>,key:string)=>r.rows.find(row=>row[0]===key)?.[1];
 it("matches reference OLS and Pearson values",()=>{
  const r=linearAnalysis(d,0,1,"dot");
  expect(metric(r,"Pearson r")).toBeCloseTo(0.8219949365267863,10);
  expect(metric(r,"Slope")).toBeCloseTo(1,10);
  expect(metric(r,"Intercept")).toBeCloseTo(0.2,10);
  expect(r.p).toBeCloseTo(0.08770664700806564,10);
  expect(r.excluded).toBe(1);
 });
 it("matches reference paired t test",()=>{
  const r=pairedAnalysis(d,0,1,"dot");
  expect(metric(r,"Statistik t")).toBeCloseTo(0.408248290463863,10);
  expect(r.p).toBeCloseTo(0.704,10);
 });
 it("matches unequal-variance Welch with explicit groups",()=>{
  const r=welchAnalysis(parseDataset("g,v\nA,10\nA,12\nA,13\nA,15\nB,5\nB,8\nB,9\nB,12\nB,13\nC,99"),0,1,"A","B","dot");
  expect(metric(r,"Statistik t")).toBeCloseTo(1.7485033745753475,10);
  expect(metric(r,"Derajat bebas")).toBeCloseTo(6.804296703633044,10);
  expect(r.p).toBeCloseTo(0.12509231019465364,10);
  expect(r.excluded).toBe(1);
 });
 it("guards degenerate and incomplete datasets",()=>{
  expect(()=>linearAnalysis(parseDataset("x,y\n1,1\n1,2\n1,3"),0,1,"dot")).toThrow();
  expect(pairedAnalysis(parseDataset("x,y\n1,2\n2,3\n3,4"),0,1,"dot").p).toBeNull();
  expect(linearAnalysis(parseDataset("x,y\n1,2\n2,4\n3,6"),0,1,"dot").p).toBeNull();
  expect(tTwoSided(0,10)).toBe(1);
  expect(tTwoSided(2.2281388519649385,10)).toBeCloseTo(0.05,9);
 });
});
