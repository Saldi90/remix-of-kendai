import {DEFAULT_AI_CONFIG,OPENAI_BASE,modelId,discoveredModelId,protocolId,parseModelCatalog,publicModelChoices,validatedBase,validateApprovedConfig,aiConfigSchema,type ApprovedProvider,type AIConfig} from "./ai-config";
import {databaseConfigEnabled,readDatabaseConfig,storeDatabaseConfig,databaseProviders,getDatabaseProviderKey,addDatabaseProvider,providerSetupStatus} from "./ai-config-db.server";
import type {ProviderInput} from "./ai-config";
const MAX_BYTES=40000;
const enabled=databaseConfigEnabled;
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
export async function readAIConfiguration(){
 const providers=await approvedProviders();
 const fallback={config:validateApprovedConfig(DEFAULT_AI_CONFIG,providers),revision:null,updatedAt:null,providers,editable:enabled(),store:enabled()?"database" as const:"default" as const,canAddProvider:enabled()};
 if(!enabled())return fallback;
 const record=await readDatabaseConfig();
 return record?{...fallback,...record,config:validateApprovedConfig(record.config,providers,false)}:fallback;
}
// Management-only read. A broken configuration store never becomes a runtime fallback.
export async function readAIConfigurationForEditor(){
 const setup=await providerSetupStatus().catch(()=>({ready:false,allowedUrls:[] as string[],reason:"Status database atau enkripsi belum dapat diperiksa."}));
 let providers:ApprovedProvider[]=[];let providerWarning:string|null=null;
 try{providers=await approvedProviders();}catch{providerWarning="Daftar provider belum dapat dibaca. System Prompt dapat disimpan jika tabel settings tersedia.";try{providers=environmentProviders();}catch{}}
 try{
  const record=enabled()?await readDatabaseConfig():null;
  const config=validateApprovedConfig(record?.config??DEFAULT_AI_CONFIG,providers,false);
  return {config,revision:record?.revision??null,updatedAt:record?.updatedAt??null,providers,editable:enabled(),store:enabled()?"database" as const:"default" as const,canAddProvider:setup.ready&&!providerWarning,setup,loadWarning:providerWarning};
 }catch(e){
  const reason=e instanceof Error&&/^(Baca konfigurasi:|Server secret |Endpoint Supabase )/.test(e.message)?e.message:"Konfigurasi database belum dapat dibaca.";
  return {config:DEFAULT_AI_CONFIG,revision:null,updatedAt:null,providers,editable:false,store:"default" as const,canAddProvider:false,setup:{...setup,ready:false,reason:setup.reason??reason},loadWarning:reason};
 }
}
export async function writeSystemPrompt(actor:string,expected:string|null,instructions:string){
 if(!enabled())throw Error("Penyimpanan konfigurasi AI dinonaktifkan pada server.");
 const current=await readDatabaseConfig();
 if((current?.revision??null)!==expected)throw Error("Konfigurasi berubah. Muat ulang sebelum menyimpan.");
 const config=aiConfigSchema.parse({...(current?.config??DEFAULT_AI_CONFIG),instructions});
 const revision=crypto.randomUUID(),updatedAt=new Date().toISOString();
 await storeDatabaseConfig(actor,expected,config,revision,updatedAt);
 const record=await readDatabaseConfig();
 if(record?.revision!==revision||record.config.instructions!==config.instructions)throw Error("Verifikasi penyimpanan gagal. Muat ulang.");
 return revision;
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
 if(!enabled())throw Error("Aktifkan database Supabase konfigurasi terlebih dahulu.");
 const current=await readAIConfiguration();if(current.revision!==expected)throw Error("Konfigurasi telah berubah. Muat ulang.");
 const {instructions:oldPrompt,...oldRest}=current.config;
 const {instructions:newPrompt,...newRest}=raw;
 const promptOnly=JSON.stringify(oldRest)===JSON.stringify(newRest);
 const config=validateApprovedConfig(raw,current.providers,!promptOnly);
 // Inactive configuration can be staged without a working key; runtime still verifies all active routes.
 const revision=crypto.randomUUID(),updatedAt=new Date().toISOString(),body=JSON.stringify({revision,updatedAt,config});
 if(new TextEncoder().encode(body).length>MAX_BYTES)throw Error("Konfigurasi terlalu besar.");
 await storeDatabaseConfig(actor,expected,config,revision,updatedAt);
 const after=await readAIConfiguration();if(after.revision!==revision)throw Error("Konfigurasi berubah bersamaan. Muat ulang.");
 return {...after,auditComplete:true};
}
