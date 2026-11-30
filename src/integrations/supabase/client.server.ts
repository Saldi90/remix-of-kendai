// KendAI server-only Supabase access. User sessions use a separate RLS-scoped client.
import {createClient} from "@supabase/supabase-js";
import type {Database} from "./types";
import {KENDAI_SUPABASE_PROJECT,requireProjectUrl,requirePublishableKey,supabaseFetch} from "./project";
export function serverProject(){
 return {url:requireProjectUrl(process.env["SUPABASE_URL"]),key:requirePublishableKey(process.env["SUPABASE_PUBLISHABLE_KEY"])};
}
function serviceKey(){
 const key=process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
 if(!key)throw Error("Server secret Supabase belum dikonfigurasi.");
 if(key.startsWith("sb_secret_"))return key;
 // Compatibility for legacy JWT service-role keys; this checks shape/project, not signature.
 try{const part=key.split(".")[1];if(!part)throw Error();const payload=JSON.parse(atob(part.replace(/-/g,"+").replace(/_/g,"/")));
 if(payload.role==="service_role"&&payload.ref===KENDAI_SUPABASE_PROJECT)return key;}catch{}
 throw Error("Server secret tidak sesuai proyek Supabase KendAI.");
}
export function userSupabase(token:string){
 const {url,key}=serverProject();
 return createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:"Bearer "+token},fetch:supabaseFetch(url,key)}});
}
function createAdmin(){
 const {url}=serverProject(),key=serviceKey();
 return createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:supabaseFetch(url,key)}});
}
let admin:ReturnType<typeof createAdmin>|undefined;
export const supabaseAdmin=new Proxy({} as ReturnType<typeof createAdmin>,{get(_target,prop){const c=admin??=createAdmin();const value=Reflect.get(c,prop,c);return typeof value==="function"?value.bind(c):value;}});
