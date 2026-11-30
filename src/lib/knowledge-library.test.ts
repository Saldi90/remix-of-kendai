import { describe,it,expect } from "vitest";
import { knowledgeLibrary,searchPassages,makeKnowledgePrompt } from "./knowledge-library";
const id="a1234567-1234-4234-9234-123456789abc";
const lib=knowledgeLibrary.parse({title:"Riset",documents:[{id,title:"Artikel",source:"Data pengguna",text:"Pendidikan digital mendukung pembelajaran. Pendidikan inklusif."}]});
describe("local knowledge library",()=>{
 it("returns actual text and source offsets",()=>{const r=searchPassages(lib,"pendidikan digital");expect(r[0].score).toBe(2);expect(r[0].text).toBe(lib.documents[0].text);expect(searchPassages(lib,"kelautan")).toEqual([]);expect(makeKnowledgePrompt("Apa temuan?",r)).toContain('"ref": "D1"');});
 it("rejects duplicates and excessive input",()=>{expect(knowledgeLibrary.safeParse({...lib,documents:[lib.documents[0],lib.documents[0]]}).success).toBe(false);expect(knowledgeLibrary.safeParse({...lib,documents:[{...lib.documents[0],text:"a".repeat(30001)}]}).success).toBe(false);expect(()=>makeKnowledgePrompt("x",[])).toThrow();});
});
