import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Activity,Code2,ExternalLink,RefreshCw,ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccount } from "./account-context";
import { AccountDialog } from "./account-dialog";
import { getDeveloperOverview } from "@/lib/developer.functions";
export function DeveloperWorkspace(){
 const {user,ready}=useAccount();
 const [login,setLogin]=useState(false);
 return <main className="workspace"><section className="page-heading"><span className="welcome-eyebrow"><ShieldCheck className="size-3"/> Akses terbatas</span><h1>Developer Console<span className="text-primary">.</span></h1><p>Manajemen teknis dan pemantauan layanan KendAI.</p></section>
 {!ready?<p role="status" className="text-sm">Memeriksa sesi akun…</p>:!user?<section className="border rounded-xl p-5 space-y-3"><p className="text-sm">Masuk dengan akun developer, administrator atau owner yang berwenang.</p><Button onClick={()=>setLogin(true)}>Masuk</Button></section>:<DeveloperPanel key={user.id} userId={user.id}/>}
 <AccountDialog open={login} onOpenChange={setLogin}/></main>;
}
function DeveloperPanel({userId}:{userId:string}){
 const load=useServerFn(getDeveloperOverview);
 const q=useQuery({queryKey:["developer-overview",userId],queryFn:()=>load({data:{userId}}),retry:false,staleTime:0,refetchOnMount:"always",refetchOnWindowFocus:true,refetchInterval:60_000,gcTime:0});
 if(q.isError)return <section className="border rounded-xl p-4 space-y-3"><p role="alert" className="text-sm text-destructive">Akses atau kondisi layanan belum dapat diverifikasi. Data teknis disembunyikan.</p><Button variant="outline" disabled={q.isFetching} onClick={()=>void q.refetch()}>Coba lagi</Button></section>;
 if(q.isPending||q.isFetching)return <p role="status" className="text-sm text-muted-foreground">Memverifikasi akses developer dan mengambil data…</p>;
 const data=q.data;
 if(!data?.allowed)return <section className="border rounded-xl p-4 space-y-3"><p role="alert" className="text-sm font-medium">Akses ditolak</p><p className="text-xs text-muted-foreground">Role akun Anda belum memberikan akses Developer Console. Hubungi owner KendAI untuk pengaturan hak akses.</p><Button asChild variant="outline"><Link to="/">Kembali ke chat</Link></Button></section>;
 const c=data.configuration;
 const time=(t:number)=>new Date(t).toLocaleString("id-ID",{timeZone:"Asia/Makassar"})+" WITA";
 return <div className="space-y-5">
 <div className="flex flex-wrap justify-between items-center gap-2"><p className="text-xs text-muted-foreground">Role terverifikasi: {data.roles.join(", ")} · {time(data.checkedAt)}</p><Button size="sm" variant="outline" onClick={()=>void q.refetch()}><RefreshCw className="size-3"/>Perbarui</Button></div>
 <section className="border rounded-xl p-4 space-y-3"><h2 className="flex gap-2 items-center font-medium text-sm"><Activity className="size-4 text-primary"/> Aktivitas AI hari ini</h2><p className="text-xs text-muted-foreground">Periode WITA: {time(data.dayStart)} — {time(data.resetAt)}. Jumlah berdasarkan waktu permintaan tercatat, bukan token atau biaya provider.</p>
 {data.usage?<div className="grid grid-cols-2 sm:grid-cols-5 gap-2">{[["Total",data.usage.total],["Selesai",data.usage.completed],["Gagal",data.usage.failed],["Dibatalkan",data.usage.cancelled],["Status lain",data.usage.other]].map(([label,value])=><div key={label} className="border rounded-lg p-3"><p className="text-xs text-muted-foreground">{label}</p><strong className="text-xl tabular-nums">{value??"—"}</strong></div>)}</div>:<p role="alert" className="text-xs text-destructive">Statistik database tidak tersedia. Tidak ada angka pengganti.</p>}
 <p className="text-xs text-muted-foreground">Penghitungan terpisah dapat berbeda sesaat saat permintaan sedang berubah.</p></section>
 <section className="border rounded-xl p-4 space-y-3"><h2 className="font-medium text-sm">Konfigurasi layanan</h2><p className="text-xs text-muted-foreground">Status berdasarkan konfigurasi server, bukan uji koneksi ke provider. Nilai secret tidak pernah ditampilkan.</p>
 {([["Supabase",c.database?"Konfigurasi tersedia":"Belum lengkap"],["GPT-4o",c.chat?"API key tersedia":"Belum dikonfigurasi"],["AI Chat",c.chatPaused?"Maintenance":"Tidak dijeda"],["OpenAlex",c.openAlex?"API key tersedia":"Belum dikonfigurasi"],["Cloud Workspace",c.cloud?"Flag aktif · kebijakan akses perlu diverifikasi":"Nonaktif"],["Slide Image",c.slideImage?"Flag dan key tersedia · admin pilot":"Nonaktif"],["Pembayaran Premium","Belum diaktifkan"]] as const).map(([label,status])=><div key={label} className="flex justify-between gap-3 border-t pt-2 text-xs"><span>{label}</span><strong className="text-right font-medium">{status}</strong></div>)}</section>
 <section className="border rounded-xl p-4 space-y-3"><h2 className="font-medium text-sm">Model dan kredit</h2><p className="text-xs">Free: {data.quota.daily} kredit/hari · {data.quota.cost} kredit per permintaan tercatat · reset 00.00 WITA.</p><details><summary className="cursor-pointer text-xs">Lihat katalog model</summary><div className="divide-y mt-2">{data.models.map(m=><div key={m.label} className="flex justify-between gap-2 py-2 text-xs"><span>{m.label}</span><span>{m.allowed?"Diizinkan · Free":m.tier+" · terkunci"}</span></div>)}</div></details></section>
 <section className="border rounded-xl p-4 space-y-3"><h2 className="flex gap-2 items-center font-medium text-sm"><Code2 className="size-4 text-primary"/> Pengelolaan deployment</h2><p className="text-xs text-muted-foreground">Perubahan kode, Secrets, database, dan publikasi dilakukan oleh pengelola yang memiliki akses di GitHub/Lovable. Untuk menghentikan permintaan AI baru tanpa mengurangi kredit, owner dapat mengatur KENDAI_CHAT_PAUSED=true pada server. Set false untuk membuka layanan kembali. Permintaan yang sedang berjalan tidak dibatalkan.</p><div className="flex gap-2 flex-wrap"><Button asChild variant="outline"><a href="https://github.com/Saldi90/remix-of-kendai" target="_blank" rel="noopener noreferrer">GitHub<ExternalLink className="size-3"/></a></Button><Button asChild variant="outline"><a href="https://lovable.dev/projects/8a396052-4ff7-4981-8851-20cd26d803f1" target="_blank" rel="noopener noreferrer">Lovable<ExternalLink className="size-3"/></a></Button>{(data.roles.includes("owner")||data.roles.includes("admin"))&&<Button asChild variant="outline"><Link to="/admin">Admin Control Center</Link></Button>}</div><p className="text-xs text-muted-foreground">Developer Console tidak memberi hak mengubah role, melihat isi percakapan, membuka secret, mengubah saldo atau menjalankan perintah server. Role developer tidak otomatis menjadi admin.</p></section>
 </div>;
}
