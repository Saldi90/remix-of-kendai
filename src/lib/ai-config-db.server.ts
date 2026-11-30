import type {SupabaseClient} from "@supabase/supabase-js";
import type {Database,Json} from "@/integrations/supabase/types";
import {supabaseAdmin} from "@/integrations/supabase/client.server";
import {z} from "zod";
import {aiConfigSchema,providerId,protocolId,discoveredModelId,validatedBase,type AIConfig,type ApprovedProvider,type ProviderInput} from "./ai-config";
type SettingsRow={id:string;revision:string;config:Json;instructions:string;updated_at:string;updated_by:string};
type ProviderRow={id:string;label:string;base_url:string;protocol:string;key_ciphertext:string;key_iv:string;approved_models:string[];free_models:string[];updated_at:string;updated_by:string};
type Table<R>={Row:R;Insert:R;Update:Partial<R>;Relationships:[]};
type SettingsDb={public:Omit<Database["public"],"Tables">&{Tables:Database["public"]["Tables"]&{kendai_ai_settings:Table<SettingsRow>;kendai_ai_providers:Table<ProviderRow>}}};
const db=supabaseAdmin as unknown as SupabaseClient<SettingsDb>;
export const databaseConfigEnabled=()=>process.env["KENDAI_AI_CONFIG_STORE"]==="database"&&process.env["KENDAI_AI_CONFIG_ENABLED"]==="true";
function bytesToBase64(bytes:Uint8Array){let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s);}
function base64ToBytes(s:string){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
async function encryptionKey(){
 const raw=process.env["KENDAI_CONFIG_ENCRYPTION_KEY"]?.trim();
 if(!raw)throw Error("Secret enkripsi belum dikonfigurasi.");
 const bytes=base64ToBytes(raw);
 if(bytes.length!==32)throw Error("Secret enkripsi harus 32 byte dalam Base64.");
 return crypto.subtle.importKey("raw",bytes,"AES-GCM",false,["encrypt","decrypt"]);
}
const aad=(id:string,base:string)=>new TextEncoder().encode("kendai-provider:"+id+":"+base);
export function trustedProviderBase(raw:string){
 const base=validatedBase(raw);
 const allow=(process.env["KENDAI_AI_ALLOWED_BASE_URLS"]??"").split(",").map(v=>v.trim()).filter(Boolean).map(validatedBase);
 if(!allow.includes(base))throw Error("Base URL belum masuk daftar HTTPS yang disetujui owner.");
 return base;
}
export async function providerSetupStatus(){
 const allowed=(process.env["KENDAI_AI_ALLOWED_BASE_URLS"]??"").split(",").map(v=>v.trim()).filter(Boolean);
 let allowedUrls:string[]=[];
 try{allowedUrls=[...new Set(allowed.map(validatedBase))];}catch{return {ready:false,allowedUrls,reason:"Daftar Base URL server tidak valid."};}
 if(!databaseConfigEnabled())return {ready:false,allowedUrls,reason:"Mode database belum aktif. Atur KENDAI_AI_CONFIG_ENABLED=true dan KENDAI_AI_CONFIG_STORE=database setelah tabel dibuat."};
 try{await encryptionKey();}catch{return {ready:false,allowedUrls,reason:"Secret enkripsi belum tersedia atau bukan Base64 32 byte."};}
 if(!allowedUrls.length)return {ready:false,allowedUrls,reason:"Belum ada Base URL yang disetujui owner di KENDAI_AI_ALLOWED_BASE_URLS."};
 const [settings,providers]=await Promise.all([db.from("kendai_ai_settings").select("id").limit(1),db.from("kendai_ai_providers").select("id").limit(1)]);
 if(settings.error||providers.error)return {ready:false,allowedUrls,reason:"Tabel kendai_ai_settings atau kendai_ai_providers belum dapat dibaca."};
 return {ready:true,allowedUrls,reason:null};
}
export async function readDatabaseConfig(){
 const r=await db.from("kendai_ai_settings").select("revision,config,instructions,updated_at").eq("id","global").maybeSingle();
 if(r.error)throw Error("Tabel konfigurasi AI belum tersedia.");
 if(!r.data)return null;
 const config=aiConfigSchema.parse({...r.data.config as object,instructions:r.data.instructions});
 return {revision:r.data.revision,updatedAt:r.data.updated_at,config};
}
export async function storeDatabaseConfig(actor:string,expected:string|null,config:AIConfig,revision:string,updatedAt:string){
 const row:SettingsRow={id:"global",revision,config:JSON.parse(JSON.stringify(config)) as Json,instructions:config.instructions,updated_at:updatedAt,updated_by:actor};
 // Optimistic concurrency enforced by a single conditional UPDATE; first save uses primary key.
 const r=expected===null?await db.from("kendai_ai_settings").insert(row).select("revision").single():await db.from("kendai_ai_settings").update(row).eq("id","global").eq("revision",expected).select("revision").maybeSingle();
 if(r.error||r.data?.revision!==revision)throw Error("Konfigurasi belum tersimpan atau telah diubah pengelola lain. Muat ulang.");
}
export async function databaseProviders():Promise<ApprovedProvider[]>{
 if(!databaseConfigEnabled())return [];
 const r=await db.from("kendai_ai_providers").select("id,label,base_url,protocol,approved_models,free_models").limit(5);
 if(r.error)throw Error("Tabel provider belum tersedia.");
 return (r.data??[]).flatMap(row=>{
  try{const id=providerId.exclude(["openai"]).parse(row.id),baseUrl=trustedProviderBase(row.base_url),protocol=protocolId.parse(row.protocol);
  const approved=Array.from(new Set(z.array(discoveredModelId).max(300).parse(row.approved_models))),free=z.array(discoveredModelId).max(300).parse(row.free_models).filter(m=>approved.includes(m));
  return [{id,label:row.label,baseUrl,protocol,keyRef:"database:"+id,keyConfigured:true,models:approved.filter(m=>/^gpt-4o(?:-\d{4}-\d{2}-\d{2})?$/.test(m)),approvedModels:approved,freeModels:free}];}catch{return [];}
 });
}
export async function getDatabaseProviderKey(provider:ApprovedProvider){
 const r=await db.from("kendai_ai_providers").select("key_ciphertext,key_iv,base_url").eq("id",provider.id).single();
 if(r.error||!r.data||trustedProviderBase(r.data.base_url)!==provider.baseUrl)throw Error("Credential provider tidak tersedia.");
 const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:base64ToBytes(r.data.key_iv),additionalData:aad(provider.id,provider.baseUrl)},await encryptionKey(),base64ToBytes(r.data.key_ciphertext));
 return new TextDecoder().decode(plain);
}
export async function addDatabaseProvider(actor:string,input:ProviderInput){
 if(!databaseConfigEnabled())throw Error("Aktifkan tabel konfigurasi terlebih dahulu.");
 const base=trustedProviderBase(input.baseUrl);
 const approved=[...new Set(input.approvedModels)],free=[...new Set(input.freeModels)];
 if(free.some(m=>!approved.includes(m)))throw Error("Model Free harus ada di daftar model disetujui.");
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(input.id,base)},await encryptionKey(),new TextEncoder().encode(input.apiKey.trim()));
 const audit=await supabaseAdmin.from("audit_logs").insert({actor_id:actor,action:"ai_provider_add_attempt:"+input.id});
 if(audit.error)throw Error("Audit belum tersedia.");
 const r=await db.from("kendai_ai_providers").insert({id:input.id,label:input.label,base_url:base,protocol:input.protocol,key_ciphertext:bytesToBase64(new Uint8Array(ciphertext)),key_iv:bytesToBase64(iv),approved_models:approved,free_models:free,updated_at:new Date().toISOString(),updated_by:actor});
 if(r.error)throw Error("Provider belum dapat ditambahkan. Periksa slot dan Base URL.");
 const done=await supabaseAdmin.from("audit_logs").insert({actor_id:actor,action:"ai_provider_add_completed:"+input.id});
 return {ok:true as const,auditComplete:!done.error};
}
