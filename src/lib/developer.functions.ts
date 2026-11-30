import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DEVELOPER_ROLES,summarizeRequestCounts } from "./developer-policy";
import { FREE_DAILY_CREDITS,FREE_REQUEST_COST,freeDayBounds } from "./free-usage";
import { CHAT_MODELS,canUseChatModel } from "./chat-models";

export const getDeveloperOverview=createServerFn({method:"GET"})
 .middleware([requireSupabaseAuth])
 .inputValidator(z.object({userId:z.string().uuid()}))
 .handler(async({context,data})=>{
  if(context.userId!==data.userId)return {allowed:false as const};
  const checks=await Promise.all(DEVELOPER_ROLES.map(role=>context.supabase.rpc("has_role",{_user_id:context.userId,_role:role})));
  if(checks.some(r=>r.error))throw Error("Hak akses developer belum dapat diverifikasi.");
  const roles=DEVELOPER_ROLES.filter((_,i)=>checks[i].data===true);
  if(!roles.length)return {allowed:false as const};
  const now=Date.now(),{start,resetAt}=freeDayBounds(now);
  // Privileged DB reads only after a fresh, successful authorization check.
  const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
  const dayStart=new Date(start).toISOString(),dayEnd=new Date(resetAt).toISOString();
  const count=async(status?:string)=>{
   const q=supabaseAdmin.from("ai_requests").select("id",{count:"exact",head:true}).gte("created_at",dayStart).lt("created_at",dayEnd);
   const r=await (status?q.eq("status",status):q);
   if(r.error||r.count===null)throw Error("Statistik tidak tersedia.");
   return r.count;
  };
  const usage=await Promise.all([count(),count("completed"),count("failed"),count("cancelled")]).then(([total,completed,failed,cancelled])=>summarizeRequestCounts(total,completed,failed,cancelled)).catch(()=>null);
  const present=(key:string)=>Boolean(process.env[key]?.trim());
  return {
   allowed:true as const,roles,checkedAt:now,dayStart:start,resetAt,usage,
   configuration:{
    database:present("SUPABASE_URL")&&present("SUPABASE_PUBLISHABLE_KEY")&&present("SUPABASE_SERVICE_ROLE_KEY"),
    chat:present("OPENAI_API_KEY"),
    chatPaused:process.env["KENDAI_CHAT_PAUSED"]==="true",
    openAlex:present("OPENALEX_API_KEY"),
    cloud:process.env["KENDAI_WORKSPACE_ENABLED"]==="true",
    slideImage:process.env["SLIDE_IMAGE_ENABLED"]==="true"&&present("SLIDE_IMAGE_API_KEY"),
   },
   quota:{daily:FREE_DAILY_CREDITS,cost:FREE_REQUEST_COST},
   models:CHAT_MODELS.map(m=>({label:m.label,tier:m.tier,allowed:canUseChatModel(m.id)})),
  };
 });
