import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { FREE_CHAT_MODEL } from "./chat-models";
import { calculateFreeUsage, freeDayBounds } from "./free-usage";

export async function readFreeUsage(userId: string, now = Date.now(), excludeId?: string) {
  const { start, resetAt } = freeDayBounds(now);
  const { data, error } = await supabaseAdmin
    .from("ai_requests")
    .select("id,created_at")
    .eq("user_id", userId)
    .eq("model", FREE_CHAT_MODEL)
    .gte("created_at", new Date(start).toISOString())
    .lt("created_at", new Date(resetAt).toISOString())
    .order("created_at", { ascending: true })
    .limit(1000);
  if (error || !data || data.length >= 1000) throw new Error("Free usage unavailable");
  return calculateFreeUsage(data.filter(row => row.id !== excludeId).map(row => row.created_at), now);
}
