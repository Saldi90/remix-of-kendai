// Public project coordinates only. Never put server secrets in this module.
export const KENDAI_SUPABASE_PROJECT="jfeggybxaeggvappolsv";
export const KENDAI_SUPABASE_URL="https://jfeggybxaeggvappolsv.supabase.co";
export const KENDAI_SUPABASE_PUBLISHABLE_KEY="sb_publishable_wjjpLAqVQzw63mvEmyzWvw_3ef2gckH";
export function requireProjectUrl(value:string|undefined){
 const url=(value?.trim()||KENDAI_SUPABASE_URL).replace(/\/+$/,"");
 if(url!==KENDAI_SUPABASE_URL)throw Error("Endpoint Supabase tidak sesuai proyek KendAI. Periksa ENV deployment.");
 return url;
}
export function requirePublishableKey(value:string|undefined){
 const key=value?.trim()||KENDAI_SUPABASE_PUBLISHABLE_KEY;
 if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))throw Error("Gunakan publishable key Supabase proyek KendAI.");
 return key;
}
export function supabaseFetch(url:string,key:string):typeof fetch{
 return (input,init)=>{
  const requestUrl=typeof input==="string"?input:input instanceof URL?input.href:input.url;
  if(new URL(requestUrl).origin!==url)throw Error("Supabase request origin rejected.");
  const headers=new Headers(input instanceof Request?input.headers:undefined);
  new Headers(init?.headers).forEach((v,k)=>headers.set(k,v));
  headers.set("apikey",key);
  if(key.startsWith("sb_")&&headers.get("authorization")==="Bearer "+key)headers.delete("authorization");
  return fetch(input,{...init,headers,redirect:"error"});
 };
}
