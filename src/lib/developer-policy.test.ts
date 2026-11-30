import {describe,it,expect} from "vitest";
import {canViewDeveloper,summarizeRequestCounts} from "./developer-policy";
describe("developer console policy",()=>{
 it("accepts privileged technical roles but not regular or finance roles",()=>{
  for(const role of ["owner","admin","developer"])expect(canViewDeveloper([role])).toBe(true);
  for(const role of ["user","finance","support","institution_admin","Developer"])expect(canViewDeveloper([role])).toBe(false);
  expect(canViewDeveloper([])).toBe(false);
 });
 it("distinguishes unknown status and inconsistent concurrent counts",()=>{
  expect(summarizeRequestCounts(10,5,2,1)).toEqual({total:10,completed:5,failed:2,cancelled:1,other:2});
  expect(summarizeRequestCounts(1,2,0,0).other).toBeNull();
  expect(()=>summarizeRequestCounts(-1,0,0,0)).toThrow();
 });
});
