import { z } from "zod";
import { supabase } from "@/services/supabase";

const notificationSchema = z.object({
  id: z.number(),
  kind: z.enum(["message", "order", "wanted_response", "favorite_available"]),
  data: z.record(z.string(), z.unknown()),
  created_at: z.string(),
  read_at: z.string().nullable(),
});
export type AppNotification = z.infer<typeof notificationSchema>;

const prefsSchema = z.object({ messages: z.boolean(), orders: z.boolean(), wanted: z.boolean(), favorites: z.boolean() });
export type NotificationPrefs = z.infer<typeof prefsSchema>;
export const DEFAULT_PREFS: NotificationPrefs = { messages: true, orders: true, wanted: true, favorites: true };

export async function listNotifications(): Promise<AppNotification[]> {
  const { data, error } = await supabase.from("notifications").select("id, kind, data, created_at, read_at").order("created_at", { ascending: false }).limit(50);
  if (error) throw new Error(error.message);
  return z.array(notificationSchema).parse(data ?? []);
}

export async function markNotificationsRead(id?: number): Promise<void> {
  const { error } = await supabase.rpc("mark_notifications_read", id ? { p_id: id } : {});
  if (error) throw new Error(error.message);
}

export async function getPrefs(): Promise<NotificationPrefs> {
  const { data, error } = await supabase.from("notification_preferences").select("messages, orders, wanted, favorites").maybeSingle();
  if (error) throw new Error(error.message);
  return data ? prefsSchema.parse(data) : DEFAULT_PREFS;
}

export async function savePrefs(p: NotificationPrefs): Promise<void> {
  const { error } = await supabase.rpc("set_notification_preferences", { p_messages: p.messages, p_orders: p.orders, p_wanted: p.wanted, p_favorites: p.favorites });
  if (error) throw new Error(error.message);
}

export async function registerToken(token: string, platform: "ios" | "android"): Promise<void> {
  const { error } = await supabase.rpc("register_device_token", { p_token: token, p_platform: platform });
  if (error) throw new Error(error.message);
}
