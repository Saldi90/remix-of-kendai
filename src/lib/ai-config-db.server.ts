import {createClient,type SupabaseClient} from "@supabase/supabase-js";
import type {Json} from "@/integrations/supabase/types";
import {z} from "zod";
import {aiConfigSchema,providerId,protocolId,discoveredModelId,validatedBase,type AIConfig,type ApprovedProvider,type ProviderInput} from "./ai-config";
type SettingsRow={id:string;revision:string;config:Json;instructions:string;updated_at:string;updated_by:string};
type ProviderRow={id:string;label:string;base_url:string;protocol:string;approved_models:string[];free_models:string[];updated_at:string;updated_by:string};
type Table<R>={Row:R;Insert:R;Update:Partial<R>;Relationships:[]};
type CredentialRow={provider_id:string;key_ciphertext:string;key_iv:string;key_version:number;updated_at:string;updated_by:string};
type SettingsDb={public:{Tables:{kendai_ai_settings:Table<SettingsRow>;kendai_ai_providers:Table<ProviderRow>;kendai_ai_credentials:Table<CredentialRow>};Views:{};Functions:{kendai_register_provider:{Args:{p_id:string;p_label:string;p_base_url:string;p_protocol:string;p_approved_models:string[];p_free_models:string[];p_ciphertext:string;p_iv:string;p_actor:string};Returns:undefined};kendai_save_ai_settings:{Args:{p_expected:string|null;p_revision:string;p_config:Json;p_instructions:string;p_actor:string};Returns:string}};Enums:{};CompositeTypes:{}}};
let client:SupabaseClient<SettingsDb>|undefined;
export const databaseConfigEnabled=()=>process.env["KENDAI_AI_CONFIG_ENABLED"]==="true";
export function configDatabase(){
 if(client)return client;
 const raw=process.env["KENDAI_CONFIG_SUPABASE_URL"]?.trim(),key=process.env["KENDAI_CONFIG_SUPABASE_SERVICE_ROLE_KEY"]?.trim();
 if(!raw||!key)throw Error("Database Supabase konfigurasi belum dihubungkan.");
 const url=new URL(raw);
 if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||url.pathname!=="/")throw Error("URL Supabase konfigurasi harus HTTPS origin.");
 if(key.startsWith("sb_publishable_"))throw Error("Gunakan server secret atau service role, bukan publishable key.");
 client=createClient<SettingsDb>(url.origin,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>{
 const headers=new Headers(init?.headers);headers.set("apikey",key);if(key.startsWith("sb_secret_")&&headers.get("authorization")==="Bearer "+key)headers.delete("authorization");return fetch(input,{...init,headers,redirect:"error"});
 }}});
 return client;
}
const db=new Proxy({} as SupabaseClient<SettingsDb>,{get(_target,prop){const c=configDatabase();const v=Reflect.get(c,prop,c);return typeof v==="function"?v.bind(c):v;}});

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
 if(!databaseConfigEnabled())return {ready:false,allowedUrls,reason:"Mode database belum aktif. Jalankan skema Supabase mandiri lalu atur KENDAI_AI_CONFIG_ENABLED=true."};
 try{configDatabase();}catch{return {ready:false,allowedUrls,reason:"URL dan server secret Supabase konfigurasi belum tersedia."};}
 try{await encryptionKey();}catch{return {ready:false,allowedUrls,reason:"Secret enkripsi belum tersedia atau bukan Base64 32 byte."};}
 if(!allowedUrls.length)return {ready:false,allowedUrls,reason:"Belum ada Base URL yang disetujui owner di KENDAI_AI_ALLOWED_BASE_URLS."};
 const [settings,providers,credentials]=await Promise.all([db.from("kendai_ai_settings").select("id").limit(1),db.from("kendai_ai_providers").select("id").limit(1),db.from("kendai_ai_credentials").select("provider_id").limit(1)]);
 if(settings.error||providers.error||credentials.error)return {ready:false,allowedUrls,reason:"Tabel settings, providers atau credentials Supabase belum siap."};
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
 const result=await db.rpc("kendai_save_ai_settings",{p_expected:expected,p_revision:revision,p_config:JSON.parse(JSON.stringify({...config,instructions:undefined})) as Json,p_instructions:config.instructions,p_actor:actor});
 if(result.error||result.data!==revision)throw Error("Konfigurasi belum tersimpan atau sudah diubah pengelola lain. Muat ulang.");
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
 const [r,p]=await Promise.all([db.from("kendai_ai_credentials").select("key_ciphertext,key_iv,key_version").eq("provider_id",provider.id).single(),db.from("kendai_ai_providers").select("base_url").eq("id",provider.id).single()]);
 if(r.error||p.error||!r.data||!p.data||r.data.key_version!==1||trustedProviderBase(p.data.base_url)!==provider.baseUrl)throw Error("Credential provider tidak tersedia.");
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
 const result=await db.rpc("kendai_register_provider",{p_id:input.id,p_label:input.label,p_base_url:base,p_protocol:input.protocol,p_approved_models:approved,p_free_models:free,p_ciphertext:bytesToBase64(new Uint8Array(ciphertext)),p_iv:bytesToBase64(iv),p_actor:actor});
 if(result.error)throw Error("Provider belum dapat disimpan. Periksa slot, URL, dan skema Supabase.");
 return {ok:true as const,auditComplete:true};
}
