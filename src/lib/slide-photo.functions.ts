import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
const recent=new Map<string,number>();
async function bounded(url:string,max:number) {
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);
 try{const r=await fetch(url,{redirect:"error",signal:c.signal,headers:{"User-Agent":"KendAI/1.0 (academic presentation photo search)"}});if(!r.ok||!r.body)throw Error("Sumber foto tidak tersedia.");
 const reader=r.body.getReader(),parts:Uint8Array[]=[];let size=0;try{while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.length;if(size>max)throw Error("Respons terlalu besar.");parts.push(chunk.value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const result=new Uint8Array(size);let offset=0;for(const p of parts){result.set(p,offset);offset+=p.length;}return result;
 }finally{clearTimeout(timer);}
}
export const findSlidePhoto=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(z.object({query:z.string().trim().min(3).max(100)})).handler(async({context,data})=>{
 const now=Date.now();for(const [id,t] of recent)if(now-t>60000)recent.delete(id);if(recent.size>=10000||now-(recent.get(context.userId)??0)<4000)throw Error("Mohon beri jeda sebelum mencari foto.");recent.set(context.userId,now);
 const url=new URL("https://commons.wikimedia.org/w/api.php");for(const [k,v] of Object.entries({action:"query",format:"json",formatversion:"2",generator:"search",gsrnamespace:"6",gsrsearch:data.query+" filetype:bitmap",gsrlimit:"8",prop:"imageinfo",iiprop:"url|mime|extmetadata",iiurlwidth:"640"}))url.searchParams.set(k,v);
 const result=JSON.parse(new TextDecoder().decode(await bounded(url.toString(),1_000_000)));
 for(const page of result.query?.pages??[]){
  const info=page.imageinfo?.[0],license=info?.extmetadata?.LicenseShortName?.value;
  if(!["Public domain","CC0"].includes(license)||!Number.isInteger(page.pageid)||typeof info?.thumburl!=="string")continue;
  const thumb=new URL(info.thumburl);
  if(thumb.protocol!=="https:"||thumb.hostname!=="upload.wikimedia.org"||thumb.port||thumb.username||thumb.password||!thumb.pathname.startsWith("/wikipedia/commons/"))continue;
  try{const bytes=await bounded(thumb.toString(),2_500_000);const mime=bytes[0]===255&&bytes[1]===216?"image/jpeg":bytes[0]===137&&bytes[1]===80?"image/png":null;if(!mime)continue;
  let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {base64:btoa(binary),mime,caption:license+" · https://commons.wikimedia.org/?curid="+page.pageid};
  }catch{continue;}
 }
 throw Error("Tidak ditemukan foto Public Domain/CC0 yang sesuai.");
});
