import { z } from "zod";
import { validDue } from "./project-plan";
import { knowledgeLibrary } from "./knowledge-library";
export const workspaceKind=z.enum(["project","visual","library"]);
export type WorkspaceKind=z.infer<typeof workspaceKind>;
const project=z.object({title:z.string().trim().min(1).max(100),tasks:z.array(z.object({id:z.string().min(1).max(80),title:z.string().trim().min(1).max(160),due:z.string().max(10).refine(validDue),done:z.boolean()}).strict()).max(100)}).strict().refine(p=>new Set(p.tasks.map(t=>t.id)).size===p.tasks.length,"ID tugas duplikat.");
const visual=z.object({title:z.string().trim().min(1).max(80),subtitle:z.string().max(100),blocks:z.array(z.object({heading:z.string().trim().min(1).max(45),body:z.string().trim().min(1).max(150)}).strict()).min(2).max(4),source:z.string().max(140),theme:z.enum(["kendai","academic","minimal","executive","creative"]),layout:z.enum(["poster","infographic"])}).strict();
export const artifactSchema=z.discriminatedUnion("kind",[z.object({version:z.literal(1),kind:z.literal("project"),payload:project}).strict(),z.object({version:z.literal(1),kind:z.literal("visual"),payload:visual}).strict(),z.object({version:z.literal(1),kind:z.literal("library"),payload:knowledgeLibrary}).strict()]);
export type WorkspaceArtifact=z.infer<typeof artifactSchema>;
export const MAX_WORKSPACE_BYTES=100_000;
export const snapshotName=z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}--[a-z0-9-]{1,45}\.json$/);
export function makeSnapshotName(id:string,title:string){
 const slug=title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,45)||"untitled";
 return snapshotName.parse(id+"--"+slug+".json");
}
