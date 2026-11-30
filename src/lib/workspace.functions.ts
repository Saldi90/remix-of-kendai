import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { artifactSchema,workspaceKind,snapshotName,makeSnapshotName,MAX_WORKSPACE_BYTES } from "./workspace-schema";
const BUCKET="kendai-workspace";
const enabled=()=>process.env["KENDAI_WORKSPACE_ENABLED"]==="true";
function verify(actual:string,expected:string){if(actual!==expected)throw Error("Sesi akun berubah. Muat ulang workspace.");}
function guard(actual:string,expected:string){verify(actual,expected);if(!enabled())throw Error("Penyimpanan cloud belum diaktifkan.");}
const base=z.object({userId:z.string().uuid(),kind:workspaceKind});
const named=base.extend({name:snapshotName});
export const workspaceStatus=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).inputValidator(base).handler(async({context,data})=>{
 verify(context.userId,data.userId);return {enabled:enabled()};
});
export const listWorkspace=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).inputValidator(base).handler(async({context,data})=>{
 guard(context.userId,data.userId);
 const {data:files,error}=await context.supabase.storage.from(BUCKET).list(context.userId+"/"+data.kind,{limit:100,sortBy:{column:"created_at",order:"desc"}});
 if(error)throw Error("Penyimpanan cloud belum dapat dimuat. Periksa konfigurasi atau koneksi.");
 return files.filter(f=>snapshotName.safeParse(f.name).success&&!!f.id).map(f=>({name:f.name,createdAt:f.created_at??null}));
});
export const saveWorkspace=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(z.object({userId:z.string().uuid(),artifact:artifactSchema})).handler(async({context,data})=>{
 guard(context.userId,data.userId);
 const artifact=data.artifact,body=JSON.stringify(artifact);
 if(new TextEncoder().encode(body).length>MAX_WORKSPACE_BYTES)throw Error("Snapshot terlalu besar.");
 const folder=context.userId+"/"+artifact.kind;
 // Soft cap; bucket/RLS configuration must also enforce storage and abuse budgets.
 const {data:existing,error:listError}=await context.supabase.storage.from(BUCKET).list(folder,{limit:100});
 if(listError||existing.length>=100)throw Error("Penyimpanan tidak tersedia atau telah mencapai 100 snapshot.");
 const name=makeSnapshotName(crypto.randomUUID(),artifact.payload.title);
 const {error}=await context.supabase.storage.from(BUCKET).upload(folder+"/"+name,new Blob([body],{type:"application/json"}),{contentType:"application/json",upsert:false});
 if(error)throw Error("Snapshot belum berhasil disimpan.");
 return {name};
});
export const loadWorkspace=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(named).handler(async({context,data})=>{
 guard(context.userId,data.userId);
 const {data:blob,error}=await context.supabase.storage.from(BUCKET).download(context.userId+"/"+data.kind+"/"+data.name);
 if(error||!blob||blob.size>MAX_WORKSPACE_BYTES)throw Error("Snapshot tidak ditemukan atau tidak valid.");
 const artifact=artifactSchema.parse(JSON.parse(await blob.text()));
 if(artifact.kind!==data.kind)throw Error("Jenis snapshot tidak sesuai.");
 return artifact;
});
export const deleteWorkspace=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(named).handler(async({context,data})=>{
 guard(context.userId,data.userId);
 const {data:removed,error}=await context.supabase.storage.from(BUCKET).remove([context.userId+"/"+data.kind+"/"+data.name]);
 if(error||!removed?.length)throw Error("Snapshot belum berhasil dihapus.");
 return {ok:true as const};
});
