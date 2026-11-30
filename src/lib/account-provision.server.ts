import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Only a verified, authenticated account may repair its own missing basic rows.
// Never trust client-supplied email, role, metadata role, or another account ID.
export async function ensureOwnAccount(db:SupabaseClient<Database>,userId:string,token:string){
 const {data:identity,error:authError}=await db.auth.getUser(token);
 const user=identity.user;
 if(authError||!user||user.id!==userId||!user.email_confirmed_at||user.is_anonymous)throw Error("Akun belum terverifikasi. Konfirmasi email lalu masuk kembali.");
 // Use the trusted server client for the missing-row check, so a hidden row is
 // not mistaken for a missing row because of RLS.
 const [profile,roles]=await Promise.all([
  supabaseAdmin.from("profiles").select("id").eq("id",userId).maybeSingle(),
  supabaseAdmin.from("user_roles").select("role").eq("user_id",userId),
 ]);
 if(profile.error||roles.error||!roles.data)throw Error("Status akun belum dapat diverifikasi.");
 if(!profile.data){
  const candidate=user.user_metadata?.full_name;
  const full_name=typeof candidate==="string"?candidate.trim().slice(0,100):"";
  const result=await supabaseAdmin.from("profiles").upsert({id:userId,full_name},{onConflict:"id",ignoreDuplicates:true});
  if(result.error)throw Error("Profil belum dapat dibuat. Hubungi pengelola.");
 }
 if(roles.data.length===0){
  // Requires a UNIQUE(user_id,role) constraint from KendAI database foundation.
  // If absent, fail safely rather than inserting duplicate rows on concurrent logins.
  const result=await supabaseAdmin.from("user_roles").upsert({user_id:userId,role:"user"},{onConflict:"user_id,role",ignoreDuplicates:true});
  if(result.error){
   // A concurrent provisioning request may already have created a role.
   const retry=await supabaseAdmin.from("user_roles").select("role").eq("user_id",userId);
   if(retry.error||!retry.data?.length)throw Error("Role akun belum dapat dibuat. Pengelola perlu memeriksa konfigurasi user_roles.");
  }
 }
 // Confirm that the normal owner-scoped read can see the account afterwards.
 // Never return privileged data from the service client.
 const [visibleProfile,visibleRoles]=await Promise.all([
  db.from("profiles").select("id").eq("id",userId).single(),
  db.from("user_roles").select("role").eq("user_id",userId),
 ]);
 if(visibleProfile.error||visibleRoles.error||!visibleRoles.data?.length)throw Error("Profil atau role belum dapat dibaca. Hubungi pengelola untuk memeriksa RLS.");
 return {ok:true as const};
}
