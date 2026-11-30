// KendAI-owned browser client; direct Supabase Auth, no external session broker.
import {createClient} from "@supabase/supabase-js";
import type {Database} from "./types";
import {requireProjectUrl,requirePublishableKey,supabaseFetch} from "./project";
function createBrowserClient(){
 const url=requireProjectUrl(import.meta.env["VITE_SUPABASE_URL"]);
 const key=requirePublishableKey(import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]);
 const browser=typeof window!=="undefined";
 return createClient<Database>(url,key,{auth:{persistSession:browser,autoRefreshToken:browser,detectSessionInUrl:browser,flowType:"pkce"},global:{fetch:supabaseFetch(url,key)}});
}
let client:ReturnType<typeof createBrowserClient>|undefined;
export const supabase=new Proxy({} as ReturnType<typeof createBrowserClient>,{get(_target,prop){const c=client??=createBrowserClient();const value=Reflect.get(c,prop,c);return typeof value==="function"?value.bind(c):value;}});
