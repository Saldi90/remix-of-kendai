import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery,useQueryClient } from "@tanstack/react-query";
import { Cloud, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccount } from "./account-context";
import { workspaceStatus,listWorkspace,saveWorkspace,loadWorkspace,deleteWorkspace } from "@/lib/workspace.functions";
import { artifactSchema,type WorkspaceArtifact,type WorkspaceKind } from "@/lib/workspace-schema";
export function CloudSnapshots(props:{kind:WorkspaceKind;getArtifact:()=>WorkspaceArtifact;onLoad:(artifact:WorkspaceArtifact)=>void}){
 const {user,ready}=useAccount();
 if(!ready)return <p className="text-xs text-muted-foreground">Memeriksa akun workspace…</p>;
 if(!user)return <p className="text-xs text-muted-foreground">Masuk ke akun untuk menggunakan penyimpanan cloud jika tersedia.</p>;
 return <CloudPanel key={user.id+":"+props.kind} userId={user.id} {...props}/>;
}
function CloudPanel({userId,kind,getArtifact,onLoad}:{userId:string;kind:WorkspaceKind;getArtifact:()=>WorkspaceArtifact;onLoad:(a:WorkspaceArtifact)=>void}){
 const status=useServerFn(workspaceStatus),list=useServerFn(listWorkspace),save=useServerFn(saveWorkspace),load=useServerFn(loadWorkspace),remove=useServerFn(deleteWorkspace),qc=useQueryClient();
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const key=["workspace-snapshots",userId,kind];
 const s=useQuery({queryKey:["workspace-status",userId,kind],queryFn:()=>status({data:{userId,kind}}),retry:1});
 const enabled=s.data?.enabled===true&&!s.isError;
 const files=useQuery({queryKey:key,queryFn:()=>list({data:{userId,kind}}),enabled,retry:1});
 async function action(fn:()=>Promise<void>){if(busy)return;setBusy(true);setMessage("");setError("");try{await fn();}catch(e){setError(e instanceof Error?e.message:"Operasi cloud belum berhasil.");}finally{setBusy(false);}}
 return <section className="border rounded-lg p-3 space-y-2"><h4 className="flex gap-2 items-center text-sm font-medium"><Cloud className="size-4 text-primary"/> Cloud Workspace</h4>
 {s.isPending?<p className="text-xs">Memeriksa layanan…</p>:s.isError?<><p role="alert" className="text-xs text-destructive">Status cloud belum tersedia.</p><Button variant="outline" size="sm" onClick={()=>void s.refetch()}>Coba lagi</Button></>:!enabled?<p className="text-xs text-muted-foreground">Cloud belum diaktifkan. Gunakan ekspor file lokal sebagai cadangan.</p>:<>
 <p className="text-xs text-muted-foreground">Simpan versi baru ke akun Anda. Snapshot berisi teks dan pengaturan editor; bukan penyimpanan file asli atau sinkronisasi otomatis.</p>
 <div className="flex gap-2 flex-wrap"><Button size="sm" disabled={busy||files.isError||files.isPending} onClick={()=>void action(async()=>{const artifact=artifactSchema.parse(getArtifact());await save({data:{userId,artifact}});await qc.invalidateQueries({queryKey:key});setMessage("Snapshot tersimpan di cloud.");})}>Simpan versi baru</Button><Button size="sm" variant="outline" disabled={busy||files.isFetching} onClick={()=>void files.refetch()}><RefreshCw className="size-3"/>Muat ulang</Button></div>
 {files.isError?<p role="alert" className="text-xs text-destructive">Daftar snapshot belum dapat dimuat. Coba muat ulang.</p>:files.isPending?<p className="text-xs">Memuat snapshot…</p>:!files.data?.length?<p className="text-xs text-muted-foreground">Belum ada snapshot.</p>:<div className="max-h-60 overflow-auto space-y-2">{files.data.map(f=><div key={f.name} className="flex gap-2 flex-wrap items-center border rounded p-2 text-xs"><div className="flex-1 min-w-24 break-all"><strong>{f.name.slice(38,-5).replace(/-/g," ")}</strong>{f.createdAt&&<p className="text-muted-foreground">{new Date(f.createdAt).toLocaleString("id-ID",{timeZone:"Asia/Makassar"})} WITA</p>}</div><Button variant="outline" size="sm" disabled={busy} onClick={()=>{if(window.confirm("Buka snapshot dan ganti isi editor saat ini?"))void action(async()=>{const a=await load({data:{userId,kind,name:f.name}});onLoad(a);setMessage("Snapshot dibuka.");});}}>Buka</Button><Button variant="ghost" size="sm" disabled={busy} aria-label="Hapus snapshot" onClick={()=>{if(window.confirm("Hapus snapshot cloud ini?"))void action(async()=>{await remove({data:{userId,kind,name:f.name}});await qc.invalidateQueries({queryKey:key});setMessage("Snapshot dihapus.");});}}><Trash2 className="size-3"/></Button></div>)}</div>}
 </>}
 {error&&<p role="alert" className="text-xs text-destructive">{error}</p>}{message&&<p role="status" className="text-xs">{message}</p>}
 </section>;
}
