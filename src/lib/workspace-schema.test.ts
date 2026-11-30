import { describe,it,expect } from "vitest";
import { artifactSchema,makeSnapshotName,snapshotName } from "./workspace-schema";
describe("workspace snapshot contract",()=>{
 it("rejects path traversal, malformed and duplicate tasks",()=>{
  expect(snapshotName.safeParse("../other.json").success).toBe(false);
  const task={id:"a",title:"Tugas",due:"2026-12-01",done:false};
  expect(artifactSchema.safeParse({version:1,kind:"project",payload:{title:"Riset",tasks:[task]}}).success).toBe(true);
  expect(artifactSchema.safeParse({version:1,kind:"project",payload:{title:"Riset",tasks:[task,task]}}).success).toBe(false);
  expect(artifactSchema.safeParse({version:1,kind:"project",payload:{title:"Riset",tasks:[{...task,due:"2026-02-30"}]}}).success).toBe(false);
 });
 it("generates safe snapshot keys",()=>expect(makeSnapshotName("a1234567-1234-1234-1234-123456789abc","../ Riset & data")).toBe("a1234567-1234-1234-1234-123456789abc--riset-data.json"));
});
