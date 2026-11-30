import {supabaseAdmin} from "@/integrations/supabase/client.server";
import {z} from "zod";
import {DEFAULT_AI_CONFIG,OPENAI_BASE,modelId,discoveredModelId,protocolId,parseModelCatalog,publicModelChoices,validatedBase,validateApprovedConfig,aiConfigSchema,type ApprovedProvider,type AIConfig} from "./ai-config";
import {databaseConfigEnabled,readDatabaseConfig,storeDatabaseConfig,databaseProviders,getDatabaseProviderKey,addDatabaseProvider,providerSetupStatus} from "./ai-config-db.server";
import type {ProviderInput} from "./ai-config";
const BUCKET="kendai-system-config",KEY="ai.json",MAX_BYTES=40000;
const enabled=()=>process.env["KENDAI_AI_CONFIG_ENABLED"]==="true";
function models(raw:string|undefined){return [...new Set(["gpt-4o",...(raw??"").split(",").map(v=>v.trim()).filter(v=>modelId.safeParse(v).success)])].slice(0,20);}
function ids(raw:string|undefined){return [...new Set((raw??"").split(",").map(v=>v.trim()).filter(v=>discoveredModelId.safeParse(v).success))].slice(0,300);}
export function environmentProviders():ApprovedProvider[]{
 const defaults=models(process.env["KENDAI_OPENAI_APPROVED_MODELS"]);
 const providers:ApprovedProvider[]=[{id:"openai",label:"OpenAI",baseUrl:OPENAI_BASE,keyRef:"OPENAI_API_KEY",keyConfigured:!!process.env["OPENAI_API_KEY"]?.trim(),models:defaults,protocol:"responses",approvedModels:[...new Set([...defaults,...ids(process.env["KENDAI_OPENAI_MODELS"]),...ids(process.env["KENDAI_OPENAI_FREE_MODELS"])])],freeModels:[...new Set([...defaults,...ids(process.env["KENDAI_OPENAI_FREE_MODELS"])])]}];
 for(const [id,prefix] of [["gateway","KENDAI_AI_GATEWAY"],["gateway2","KENDAI_AI_GATEWAY2"],["gateway3","KENDAI_AI_GATEWAY3"],["gateway4","KENDAI_AI_GATEWAY4"],["gateway5","KENDAI_AI_GATEWAY5"]] as const){
  const base=process.env[prefix+"_BASE_URL"]?.trim();if(!base)continue;
  const url=validatedBase(base);if(url===OPENAI_BASE||providers.some(p=>p.baseUrl===url))throw Error("Base URL provider duplikat.");
  const keyRef=prefix+"_KEY",legacy=id==="gateway"?process.env["KENDAI_GATEWAY_APPROVED_MODELS"]:undefined;
  const defaults=models(process.env[prefix+"_APPROVED_MODELS"]??legacy);
  const free=[...new Set([...defaults,...ids(process.env[prefix+"_FREE_MODELS"])])];
  const protocol=protocolId.parse(process.env[prefix+"_PROTOCOL"]??"responses");
  providers.push({id,label:process.env[prefix+"_LABEL"]?.trim().slice(0,50)||"OpenAI Compatible "+id.replace("gateway",""),baseUrl:url,keyRef,keyConfigured:!!process.env[keyRef]?.trim(),models:defaults,protocol,approvedModels:[...new Set([...free,...ids(process.env[prefix+"_MODELS"])])],freeModels:free});
 }
 return providers;
}
export async function approvedProviders():Promise<ApprovedProvider[]>{
 const env=environmentProviders(),stored=await databaseProviders();
 return [...env,...stored.filter(p=>!env.some(e=>e.id===p.id||e.baseUrl===p.baseUrl))];
}
async function providerKey(p:ApprovedProvider){return p.keyRef.startsWith("database:")?getDatabaseProviderKey(p):process.env[p.keyRef]?.trim();}
export async function registerProvider(actor:string,input:ProviderInput){
 const existing=await approvedProviders();
 if(existing.some(p=>p.id===input.id||p.baseUrl===validatedBase(input.baseUrl)))throw Error("Slot atau Base URL telah digunakan.");
 return addDatabaseProvider(actor,input);
}
const discoveryLimit=new Map<string,number>();
export async function discoverProviderModels(actor:string,id:ApprovedProvider["id"]){
 const provider=(await approvedProviders()).find(p=>p.id===id);
 if(!provider||!provider.keyConfigured)throw Error("Provider atau API key belum tersedia.");
 const now=Date.now(),last=discoveryLimit.get(actor)??0;if(now-last<3000)throw Error("Tunggu sebelum memuat katalog lagi.");
 if(discoveryLimit.size>=1000)discoveryLimit.clear();discoveryLimit.set(actor,now);
 const control=new AbortController(),timer=setTimeout(()=>control.abort(),12000);
 try{
  const res=await fetch(provider.baseUrl+"/models",{headers:{Authorization:"Bearer "+await providerKey(provider),Accept:"application/json"},redirect:"error",signal:control.signal});
  if(!res.ok||!res.body){await res.body?.cancel();throw Error("Provider tidak mengembalikan katalog model.");}
  const reader=res.body.getReader(),decoder=new TextDecoder();let text="",size=0;
  try{while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>2_000_000)throw Error("Katalog terlalu besar (maksimal 2 MB).");text+=decoder.decode(chunk.value,{stream:true});}text+=decoder.decode();}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const parsed=parseModelCatalog(JSON.parse(text));
  return {provider:id,...parsed,checkedAt:new Date().toISOString()};
 }catch{throw Error("Katalog /models gagal dimuat atau tidak kompatibel. Periksa endpoint, key dan format respons.");}finally{clearTimeout(timer);}
}
const recordSchema=z.object({revision:z.string().uuid(),updatedAt:z.string().datetime(),config:aiConfigSchema}).strict();
export async function readAIConfiguration(){
 const providers=await approvedProviders();
 const fallback={config:validateApprovedConfig(DEFAULT_AI_CONFIG,providers),revision:null,updatedAt:null,providers,editable:enabled(),store:databaseConfigEnabled()?"database" as const:enabled()?"bucket" as const:"default" as const,canAddProvider:databaseConfigEnabled()};
 if(!enabled())return fallback;
 if(databaseConfigEnabled()){const record=await readDatabaseConfig();return record?{...fallback,...record,config:validateApprovedConfig(record.config,providers,false)}:fallback;}
 const bucket=supabaseAdmin.storage.from(BUCKET),listed=await bucket.list("",{search:KEY,limit:10});
 if(listed.error||!listed.data)throw Error("Penyimpanan konfigurasi AI belum tersedia.");
 if(!listed.data.some(f=>f.name===KEY&&f.id))return fallback;
 const result=await bucket.download(KEY);
 if(result.error||!result.data||result.data.size>MAX_BYTES)throw Error("Konfigurasi AI belum dapat dimuat.");
 const row=recordSchema.parse(JSON.parse(await result.data.text()));
 return {...fallback,...row,config:validateApprovedConfig(row.config,providers,false)};
}
// Management-only read. A broken configuration store never becomes a runtime fallback.
export async function readAIConfigurationForEditor(){
 const setup=await providerSetupStatus().catch(()=>({ready:false,allowedUrls:[] as string[],reason:"Status database atau enkripsi belum dapat diperiksa."}));
 try{const current=await readAIConfiguration();return {...current,canAddProvider:setup.ready,setup,loadWarning:null as string|null};}
 catch{
  let providers:ApprovedProvider[]=[];
  try{providers=environmentProviders();}catch{}
  return {config:DEFAULT_AI_CONFIG,revision:null,updatedAt:null,providers,editable:false,store:"default" as const,canAddProvider:false,setup:{...setup,ready:false},loadWarning:"Konfigurasi aktif tidak dapat dibaca. Form hanya untuk menyiapkan input; penyimpanan diblokir sampai koneksi diperbaiki."};
 }
}
export type AITransport={apiKey:string;endpoint:string;model:string;protocol:"responses"|"chat_completions";documents:boolean};
export async function runtimeAI(selection="gpt-4o"){
 const current=await readAIConfiguration();
 const route=selection==="gpt-4o"?null:(current.config.routes??[]).find(r=>"route-"+r.id===selection&&r.enabled&&r.tier==="Free");
 if(selection!=="gpt-4o"&&!route)throw Error("Model belum diizinkan.");
 const provider=current.providers.find(p=>p.id===(route?route.provider:current.config.provider));
 if(!provider||provider.baseUrl!==(route?route.baseUrl:current.config.baseUrl))throw Error("Provider tidak tersedia atau Base URL berubah.");
 const model=route?route.model:current.config.model;
 if(!route&&!provider.models.includes(model))throw Error("Model default tidak disetujui.");
 if(route&&!(provider.approvedModels??provider.models).includes(model))throw Error("Model belum disetujui.");
 if(route&&!(provider.freeModels??provider.models).includes(model))throw Error("Model bukan Free.");
 const apiKey=await providerKey(provider);if(!apiKey)throw Error("API key belum dikonfigurasi.");
 const protocol=provider.protocol??"responses";
 return {apiKey,endpoint:provider.baseUrl+(protocol==="responses"?"/responses":"/chat/completions"),model,protocol,documents:provider.id==="openai"&&protocol==="responses"&&modelId.safeParse(model).success,config:current.config};
}
export async function availableChatModels(){const c=await readAIConfiguration();return publicModelChoices(c.config,c.providers);}

export async function writeAIConfiguration(actor:string,expected:string|null,raw:AIConfig){
 if(!enabled())throw Error("Aktifkan penyimpanan konfigurasi privat terlebih dahulu.");
 const current=await readAIConfiguration();if(current.revision!==expected)throw Error("Konfigurasi telah berubah. Muat ulang.");
 const {instructions:oldPrompt,...oldRest}=current.config;
 const {instructions:newPrompt,...newRest}=raw;
 const promptOnly=JSON.stringify(oldRest)===JSON.stringify(newRest);
 const config=validateApprovedConfig(raw,current.providers,!promptOnly);
 if(!promptOnly&&!publicModelChoices(config,current.providers).some(m=>m.available))throw Error("Aktifkan minimal satu model Free dengan API key yang tersedia.");
 const revision=crypto.randomUUID(),updatedAt=new Date().toISOString(),body=JSON.stringify({revision,updatedAt,config});
 if(new TextEncoder().encode(body).length>MAX_BYTES)throw Error("Konfigurasi terlalu besar.");
 const audit=await supabaseAdmin.from("audit_logs").insert({actor_id:actor,action:"ai_config_update_attempt:"+revision});
 if(audit.error)throw Error("Audit belum tersedia. Konfigurasi tidak diubah.");
 if(databaseConfigEnabled())await storeDatabaseConfig(actor,expected,config,revision,updatedAt);
 else{const saved=await supabaseAdmin.storage.from(BUCKET).upload(KEY,new Blob([body],{type:"application/json"}),{contentType:"application/json",upsert:true});if(saved.error)throw Error("Konfigurasi belum dapat disimpan.");}
 const after=await readAIConfiguration();if(after.revision!==revision)throw Error("Konfigurasi berubah bersamaan. Muat ulang.");
 const completed=await supabaseAdmin.from("audit_logs").insert({actor_id:actor,action:"ai_config_update_completed:"+revision});
 return {...after,auditComplete:!completed.error};
}
