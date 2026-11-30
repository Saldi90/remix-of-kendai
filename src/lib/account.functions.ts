import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { profileSchema } from "./kendai";
import { z } from "zod";
import { canViewDeveloper } from "./developer-policy";
export const getAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [profile, wallet, roles] = await Promise.all([
      context.supabase.from("profiles").select("*").eq("id", context.userId).single(),
      context.supabase.from("credit_wallets").select("*").eq("user_id", context.userId).single(),
      context.supabase.from("user_roles").select("role").eq("user_id", context.userId),
    ]);
    if (profile.error) throw new Error("Profil belum dapat dimuat.");
    return {
      profile: profile.data,
      wallet: wallet.data,
      roles: roles.error ? [] : roles.data?.map(r=>r.role)??[],
      roleStatus: roles.error ? "unavailable" as const : roles.data?.length ? "ready" as const : "missing" as const,
      isAdmin: !roles.error && (roles.data?.some((r) => r.role === "admin" || r.role === "owner") ?? false),
      isDeveloper: !roles.error && canViewDeveloper(roles.data?.map(r=>r.role)??[]),
    };
  });
export const repairOwnAccount = createServerFn({method:"POST"})
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({userId:z.string().uuid()}))
  .handler(async ({context,data})=>{
    if(context.userId!==data.userId)throw Error("Sesi akun berubah.");
    const {ensureOwnAccount}=await import("./account-provision.server");
    return ensureOwnAccount(context.supabase,context.userId,context.token);
  });
export const saveProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(profileSchema)
  .handler(async ({ context, data }) => {
    const result = await context.supabase
      .from("profiles")
      .update(data)
      .eq("id", context.userId)
      .select("*")
      .single();
    if (result.error) throw new Error("Profil belum berhasil disimpan.");
    return result.data;
  });
// Update only the requested preference, not a stale copy of the entire profile.
export const saveThemePreference = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ theme: z.enum(["dark", "light", "system"]) }))
  .handler(async ({ context, data }) => {
    const result = await context.supabase
      .from("profiles")
      .update({ theme: data.theme })
      .eq("id", context.userId)
      .select("theme")
      .single();
    if (result.error) throw new Error("Preferensi tampilan belum berhasil disimpan.");
    return result.data;
  });
export const listConversations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("conversations")
      .select("id,title,updated_at")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false })
      .limit(50);
    if (error) throw new Error("Riwayat belum dapat dimuat.");
    return data;
  });
export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [admin, owner] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
    ]);
    if (!admin.data && !owner.data) return { allowed: false as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [users, conversations, requests, audits] = await Promise.all([
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("conversations").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("ai_requests").select("id", { count: "exact", head: true }),
      context.supabase
        .from("audit_logs")
        .select("id,action,created_at")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    if (users.error || conversations.error || requests.error || audits.error)
      throw new Error("Ringkasan belum dapat dimuat.");
    return {
      allowed: true as const,
      users: users.count ?? 0,
      conversations: conversations.count ?? 0,
      requests: requests.count ?? 0,
      audits: audits.data,
    };
  });
