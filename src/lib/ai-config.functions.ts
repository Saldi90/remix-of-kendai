import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireSupabaseAuth} from "@/integrations/supabase/auth-middleware";
import type {SupabaseClient} from "@supabase/supabase-js";
import type {Database} from "@/integrations/supabase/types";
import {aiConfigSchema,providerId,providerInput} from "./ai-config";
const access=z.object({userId:z.string().uuid(),role:z.enum(["owner","developer"])});
async function verify(db:SupabaseClient<Database>,actual:string,data:z.infer<typeof access>){
 if(actual!==data.userId)throw Error("Sesi berubah.");
 const r=await db.rpc("has_role",{_user_id:actual,_role:data.role});if(r.error||r.data!==true)throw Error("Akses konfigurasi AI ditolak.");
}
export const getAIConfiguration=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).inputValidator(access).handler(async({context,data})=>{
 await verify(context.supabase,context.userId,data);
 const {readAIConfigurationForEditor}=await import("./ai-config.server");return readAIConfigurationForEditor();
});
export const saveAIConfiguration=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(access.extend({expected:z.string().uuid().nullable(),config:aiConfigSchema})).handler(async({context,data})=>{
 await verify(context.supabase,context.userId,data);
 const {writeAIConfiguration,readAIConfigurationForEditor}=await import("./ai-config.server");const saved=await writeAIConfiguration(context.userId,data.expected,data.config);const fresh=await readAIConfigurationForEditor();if(fresh.revision!==saved.revision||!fresh.editable)throw Error("Konfigurasi telah tersimpan, tetapi verifikasi ulang gagal. Muat ulang.");return {...fresh,auditComplete:saved.auditComplete};
});

export const fetchProviderModels=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(access.extend({provider:providerId})).handler(async({context,data})=>{
 await verify(context.supabase,context.userId,data);
 const {discoverProviderModels}=await import("./ai-config.server");return discoverProviderModels(context.userId,data.provider);
});
export const getAvailableChatModels=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).handler(async()=>{
 const {availableChatModels}=await import("./ai-config.server");return availableChatModels();
});

export const createAIProvider=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(access.extend({provider:providerInput})).handler(async({context,data})=>{
 await verify(context.supabase,context.userId,data);
 const {registerProvider}=await import("./ai-config.server");
 return registerProvider(context.userId,data.provider);
});

export const saveSystemPrompt=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(access.extend({expected:z.string().uuid().nullable(),instructions:z.string().trim().min(1).max(8000)})).handler(async({context,data})=>{
 await verify(context.supabase,context.userId,data);
 const {writeSystemPrompt,readAIConfigurationForEditor}=await import("./ai-config.server");
 const revision=await writeSystemPrompt(context.userId,data.expected,data.instructions);
 const fresh=await readAIConfigurationForEditor();
 if(fresh.revision!==revision||!fresh.editable)throw Error("Prompt tersimpan, tetapi belum dapat dibaca ulang. Muat ulang.");
 return {...fresh,auditComplete:true as const};
});
