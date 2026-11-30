import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { slideImagePrompt } from "./slide-image-policy";
import { PPT_THEMES } from "./agent-templates";

// Disabled by default; separate provider project with a spending limit is required.
// Per-process throttle is NOT a durable or distributed billing control.
let day=0,used=0,inFlight=false,last=0;
function reserve(){
  const now=Date.now(),today=Math.floor(now/86400000);
  if(day!==today){day=today;used=0;}
  if(inFlight||now-last<10_000||used>=8)throw Error("Batas uji coba gambar tercapai. Gunakan ilustrasi lokal.");
  inFlight=true;last=now;used++;
}
const input=z.object({
  title:z.string().trim().min(1).max(100),
  bullets:z.array(z.string().trim().min(1).max(140)).min(1).max(5),
  theme:z.enum(["kendai","academic","minimal","executive","creative"]),
});
export const generateSlideImage=createServerFn({method:"POST"})
  .middleware([requireSupabaseAuth])
  .inputValidator(input)
  .handler(async({context,data})=>{
    const key=process.env["SLIDE_IMAGE_API_KEY"];
    if(process.env["SLIDE_IMAGE_ENABLED"]!=="true"||!key)throw Error("AI Image belum dikonfigurasi.");
    const roles=await Promise.all([
      context.supabase.rpc("has_role",{_user_id:context.userId,_role:"admin"}),
      context.supabase.rpc("has_role",{_user_id:context.userId,_role:"owner"}),
    ]);
    if(!roles.some(role=>!role.error&&role.data===true))throw Error("Uji coba gambar hanya untuk admin.");
    reserve();
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),65_000);
    try{
      const theme=PPT_THEMES.find(t=>t.id===data.theme)!;
      const response=await fetch("https://api.openai.com/v1/images/generations",{
        method:"POST",redirect:"error",signal:controller.signal,
        headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
        body:JSON.stringify({model:"gpt-image-2.5-flare",prompt:slideImagePrompt(data.title,data.bullets,theme.name+" #"+theme.accent),n:1,size:"1536x1024",quality:"low",output_format:"jpeg",output_compression:80,moderation:"auto"}),
      });
      if(!response.ok)throw Error("provider error");
      if(!response.body)throw Error("empty image response");
      const reader=response.body.getReader(),decoder=new TextDecoder();
      let raw="",size=0;
      try{while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.length;if(size>7_500_000)throw Error("image response too large");raw+=decoder.decode(chunk.value,{stream:true});}raw+=decoder.decode();}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
      const base64=JSON.parse(raw)?.data?.[0]?.b64_json;
      if(typeof base64!=="string"||base64.length>6_500_000||!base64.startsWith("/9j/")||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw Error("invalid image");
      return {base64,mime:"image/jpeg" as const};
    }catch{throw Error("Gambar AI belum berhasil dibuat. Ilustrasi lokal tetap tersedia.");}
    finally{clearTimeout(timer);inFlight=false;}
  });
