import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireSupabaseAuth} from "@/integrations/supabase/auth-middleware";
import {DASHBOARD_ROLES,PANELS,canAccessPanel} from "./dashboard-policy";
import {freeDayBounds,FREE_DAILY_CREDITS} from "./free-usage";
import {FREE_CHAT_MODEL} from "./chat-models";
import {modules,agentCardStatus} from "./kendai";
export const getDashboardRoles=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).inputValidator(z.object({userId:z.string().uuid()})).handler(async({context,data})=>{
 if(context.userId!==data.userId)throw Error("Sesi berubah.");
 const checks=await Promise.all(DASHBOARD_ROLES.map(role=>context.supabase.rpc("has_role",{_user_id:context.userId,_role:role})));
 if(checks.some(r=>r.error))throw Error("Role tidak dapat diverifikasi.");
 return DASHBOARD_ROLES.filter((_,i)=>checks[i].data===true);
});
const input=z.object({userId:z.string().uuid(),role:z.enum(DASHBOARD_ROLES),panel:z.enum(PANELS),page:z.number().int().min(0).max(1000).default(0),lookup:z.string().max(36).default("")});
export const getDashboardPanel=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).inputValidator(input).handler(async({context,data})=>{
 if(context.userId!==data.userId||!canAccessPanel([data.role],data.role,data.panel))return {allowed:false as const};
 const check=await context.supabase.rpc("has_role",{_user_id:context.userId,_role:data.role});
 if(check.error)throw Error("Hak akses belum dapat diverifikasi.");
 if(check.data!==true)return {allowed:false as const};
 const {start,resetAt}=freeDayBounds(Date.now()),day=86400000;
 if(data.panel==="personal"){
  const {readFreeUsage}=await import("./free-usage.server");
  const [usage,conversations]=await Promise.all([readFreeUsage(context.userId).catch(()=>null),context.supabase.from("conversations").select("id",{count:"exact",head:true}).eq("user_id",context.userId)]);
  return {allowed:true as const,panel:"personal" as const,usage,conversations:conversations.error?null:conversations.count};
 }
 if(data.panel==="institution")return {allowed:true as const,panel:"institution" as const};
 if(data.panel==="content")return {allowed:true as const,panel:"content" as const,agents:modules.map(m=>({name:m.name,description:m.description,status:agentCardStatus(m.id)}))};
 if(data.panel==="ai_config")return {allowed:true as const,panel:"ai_config" as const};
 if(data.panel==="config"){
  const present=(key:string)=>Boolean(process.env[key]?.trim());
  return {allowed:true as const,panel:"config" as const,services:[{name:"Supabase",status:present("SUPABASE_URL")&&present("SUPABASE_SERVICE_ROLE_KEY")?"Konfigurasi tersedia":"Belum lengkap"},{name:"GPT-4o",status:present("OPENAI_API_KEY")?"API key tersedia":"Belum dikonfigurasi"},{name:"AI Chat",status:process.env["KENDAI_CHAT_PAUSED"]==="true"?"Maintenance":"Tidak dijeda"},{name:"OpenAlex",status:present("OPENALEX_API_KEY")?"Key tersedia":"Belum dikonfigurasi"},{name:"Cloud Workspace",status:process.env["KENDAI_WORKSPACE_ENABLED"]==="true"?"Flag aktif; verifikasi RLS":"Nonaktif"},{name:"Slide Image",status:process.env["SLIDE_IMAGE_ENABLED"]==="true"&&present("SLIDE_IMAGE_API_KEY")?"Pilot admin dikonfigurasi":"Nonaktif"}]};
 }
 // Privileged access only after checking the exact role/panel combination.
 const {supabaseAdmin:db}=await import("@/integrations/supabase/client.server");
 const count=async(q:PromiseLike<{count:number|null;error:unknown}>)=>{const r=await q;return r.error?null:r.count;};
 function requests(from:number,to:number,status?:string,model?:string){
  let q=db.from("ai_requests").select("id",{count:"exact",head:true}).gte("created_at",new Date(from).toISOString()).lt("created_at",new Date(to).toISOString());
  if(status)q=q.eq("status",status);if(model)q=q.eq("model",model);return count(q);
 }
 function profiles(from?:number,to?:number){let q=db.from("profiles").select("id",{count:"exact",head:true});if(from!==undefined&&to!==undefined)q=q.gte("created_at",new Date(from).toISOString()).lt("created_at",new Date(to).toISOString());return count(q);}
 if(data.panel==="overview"){
  const [users,conversations,total,today,created]=await Promise.all([profiles(),count(db.from("conversations").select("id",{count:"exact",head:true})),count(db.from("ai_requests").select("id",{count:"exact",head:true})),requests(start,resetAt),profiles(start,resetAt)]);
  return {allowed:true as const,panel:"overview" as const,metrics:[{label:"Profil terdaftar",value:users},{label:"Percakapan",value:conversations},{label:"Total permintaan AI",value:total},{label:"Permintaan hari ini",value:today},{label:"Profil baru hari ini",value:created}]};
 }
 if(data.panel==="ai"){
  const [total,completed,failed,cancelled]=await Promise.all([requests(start,resetAt),requests(start,resetAt,"completed"),requests(start,resetAt,"failed"),requests(start,resetAt,"cancelled")]);
  const catalog=await import("./ai-config.server").then(m=>m.availableChatModels()).catch(()=>null);
  return {allowed:true as const,panel:"ai" as const,metrics:[{label:"Permintaan hari ini",value:total},{label:"Selesai",value:completed},{label:"Gagal",value:failed},{label:"Dibatalkan",value:cancelled}],models:catalog?.map(m=>({label:m.label,tier:m.tier,allowed:m.available}))??[],catalogAvailable:catalog!==null};
 }
 if(data.panel==="analytics"||data.panel==="marketing"){
  const days=await Promise.all(Array.from({length:7},async(_,i)=>{const from=start-(6-i)*day,to=from+day;const [total,newProfiles]=await Promise.all([requests(from,to),profiles(from,to)]);return {date:new Date(from+8*3600000).toISOString().slice(0,10),total,newProfiles};}));
  return {allowed:true as const,panel:data.panel,days};
 }
 if(data.panel==="credits"){
  const [wallets,ledger,free]=await Promise.all([count(db.from("credit_wallets").select("user_id",{count:"exact",head:true})),count(db.from("credit_ledger").select("id",{count:"exact",head:true})),requests(start,resetAt,undefined,FREE_CHAT_MODEL)]);
  return {allowed:true as const,panel:"credits" as const,daily:FREE_DAILY_CREDITS,metrics:[{label:"Wallet tercatat",value:wallets},{label:"Entri ledger",value:ledger},{label:"Permintaan Free hari ini",value:free}]};
 }
 if(data.panel==="finance"){
  const r=await db.from("credit_ledger").select("id,amount,kind,created_at").order("created_at",{ascending:false}).limit(50);
  if(r.error)throw Error("Ledger belum dapat dimuat.");
  return {allowed:true as const,panel:"finance" as const,ledger:r.data??[],income:null,expenses:null};
 }
 if(data.panel==="users"){
  const r=await db.from("profiles").select("id,full_name,created_at",{count:"exact"}).order("created_at",{ascending:false}).order("id").range(data.page*30,data.page*30+29);
  if(r.error)throw Error("Daftar profil belum dapat dimuat.");
  const rows=r.data??[],ids=rows.map(p=>p.id);
  const roles=ids.length?await db.from("user_roles").select("user_id,role").in("user_id",ids):{data:[],error:null};
  if(roles.error)throw Error("Role belum dapat dimuat.");
  return {allowed:true as const,panel:"users" as const,total:r.count,users:rows.map(p=>({...p,roles:(roles.data??[]).filter(x=>x.user_id===p.id).map(x=>x.role)}))};
 }
 if(data.panel==="support"){
  if(!data.lookup)return {allowed:true as const,panel:"support" as const,account:null};
  const id=z.string().uuid().parse(data.lookup);
  const [p,r]=await Promise.all([db.from("profiles").select("id,created_at").eq("id",id).maybeSingle(),db.from("user_roles").select("role").eq("user_id",id)]);
  if(p.error||r.error)throw Error("Status akun belum dapat diperiksa.");
  return {allowed:true as const,panel:"support" as const,account:p.data?{id:p.data.id,createdAt:p.data.created_at,hasRole:!!r.data?.length}:null};
 }
 if(data.panel==="audit"){
  const r=await db.from("audit_logs").select("id,action,created_at").order("created_at",{ascending:false}).limit(50);
  if(r.error)throw Error("Audit belum tersedia.");
  return {allowed:true as const,panel:"audit" as const,audits:r.data??[]};
 }
 return {allowed:false as const};
});
