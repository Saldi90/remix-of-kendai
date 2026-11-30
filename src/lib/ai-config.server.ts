import {supabaseAdmin} from "@/integrations/supabase/client.server";
import {z} from "zod";
import {DEFAULT_AI_CONFIG,OPENAI_BASE,modelId,validatedBase,validateApprovedConfig,aiConfigSchema,type ApprovedProvider,type AIConfig} from "./ai-config";
const BUCKET="kendai-system-config",KEY="ai.json",MAX_BYTES=40000;
const enabled=()=>process.env["KENDAI_AI_CONFIG_ENABLED"]==="true";
function models(raw:string|undefined){return [...new Set(["gpt-4o",...(raw??"").split(",").map(v=>v.trim()).filter(v=>modelId.safeParse(v).success)])].slice(0,20);}
export function approvedProviders():ApprovedProvider[]{
 const providers:ApprovedProvider[]=[{id:"openai",label:"OpenAI",baseUrl:OPENAI_BASE,keyRef:"OPENAI_API_KEY",keyConfigured:!!process.env["OPENAI_API_KEY"]?.trim(),models:models(process.env["KENDAI_OPENAI_APPROVED_MODELS"])}];
 const base=process.env["KENDAI_AI_GATEWAY_BASE_URL"]?.trim();
 if(base){const url=validatedBase(base);if(url===OPENAI_BASE)throw Error("Gunakan slot OpenAI untuk endpoint resmi.");
 providers.push({id:"gateway",label:"Gateway Responses disetujui owner",baseUrl:url,keyRef:"KENDAI_AI_GATEWAY_KEY",keyConfigured:!!process.env["KENDAI_AI_GATEWAY_KEY"]?.trim(),models:models(process.env["KENDAI_GATEWAY_APPROVED_MODELS"])});}
 return providers;
}
const recordSchema=z.object({revision:z.string().uuid(),updatedAt:z.string().datetime(),config:aiConfigSchema}).strict();
export async function readAIConfiguration(){
 const providers=approvedProviders();
 const fallback={config:validateApprovedConfig(DEFAULT_AI_CONFIG,providers),revision:null,updatedAt:null,providers,editable:enabled()};
 if(!enabled())return fallback;
 const bucket=supabaseAdmin.storage.from(BUCKET),listed=await bucket.list("",{search:KEY,limit:10});
 if(listed.error||!listed.data)throw Error("Penyimpanan konfigurasi AI belum tersedia.");
 if(!listed.data.some(f=>f.name===KEY&&f.id))return fallback;
 const result=await bucket.download(KEY);
 if(result.error||!result.data||result.data.size>MAX_BYTES)throw Error("Konfigurasi AI belum dapat dimuat.");
 const row=recordSchema.parse(JSON.parse(await result.data.text()));
 return {...row,config:validateApprovedConfig(row.config,providers),providers,editable:true};
}
export type AITransport={apiKey:string;endpoint:string;model:string};
export async function runtimeAI(){
 const current=await readAIConfiguration(),provider=current.providers.find(p=>p.id===current.config.provider);
 if(!provider)throw Error("Provider tidak tersedia.");
 const apiKey=process.env[provider.keyRef]?.trim();if(!apiKey)throw Error("API key belum dikonfigurasi.");
 return {apiKey,endpoint:provider.baseUrl+"/responses",model:current.config.model,config:current.config};
}
export async function writeAIConfiguration(actor:string,expected:string|null,raw:AIConfig){
 if(!enabled())throw Error("Aktifkan penyimpanan konfigurasi privat terlebih dahulu.");
 const current=await readAIConfiguration();if(current.revision!==expected)throw Error("Konfigurasi telah berubah. Muat ulang.");
 const config=validateApprovedConfig(raw,current.providers);
 if(!current.providers.find(p=>p.id===config.provider)?.keyConfigured)throw Error("API key pada slot ini belum tersedia.");
 const revision=crypto.randomUUID(),updatedAt=new Date().toISOString(),body=JSON.stringify({revision,updatedAt,config});
 if(new TextEncoder().encode(body).length>MAX_BYTES)throw Error("Konfigurasi terlalu besar.");
 const audit=await supabaseAdmin.from("audit_logs").insert({actor_id:actor,action:"ai_config_update_attempt:"+revision});
 if(audit.error)throw Error("Audit belum tersedia. Konfigurasi tidak diubah.");
 const saved=await supabaseAdmin.storage.from(BUCKET).upload(KEY,new Blob([body],{type:"application/json"}),{contentType:"application/json",upsert:true});
 if(saved.error)throw Error("Konfigurasi belum dapat disimpan.");
 const after=await readAIConfiguration();if(after.revision!==revision)throw Error("Konfigurasi berubah bersamaan. Muat ulang.");
 const completed=await supabaseAdmin.from("audit_logs").insert({actor_id:actor,action:"ai_config_update_completed:"+revision});
 return {...after,auditComplete:!completed.error};
}
