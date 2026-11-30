import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const createConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ prompt: z.string().trim().min(1).max(12000) }))
  .handler(async ({ context, data }) => {
    const result = await context.supabase
      .from("conversations")
      .insert({ user_id: context.userId, title: data.prompt.slice(0, 80) })
      .select("id")
      .single();
    if (result.error) throw new Error("Percakapan belum berhasil dibuat.");
    return result.data;
  });
export const loadConversation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const result = await context.supabase
      .from("conversations")
      .select("id,title,messages(id,role,content,created_at)")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .single();
    if (result.error) throw new Error("Percakapan tidak ditemukan.");
    return {
      ...result.data,
      messages: result.data.messages.sort((a, b) => a.created_at.localeCompare(b.created_at)),
    };
  });

export const getFreeUsage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { readFreeUsage } = await import("./free-usage.server");
    return readFreeUsage(context.userId);
  });

export const renameConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), title: z.string().trim().min(1).max(100) }))
  .handler(async ({ context, data }) => {
    const result = await context.supabase.from("conversations")
      .update({ title: data.title })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id,title")
      .single();
    if (result.error) throw new Error("Judul percakapan belum berhasil diubah.");
    return result.data;
  });
