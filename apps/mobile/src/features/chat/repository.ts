import { parseOrderError, type PaymentMethod, type ReportReason } from "@nuva/domain";
import {
  conversationRowSchema, messageRowSchema, orderRowSchema, ratingSummarySchema,
  type ConversationRow, type MessageRow, type OrderRow,
} from "@nuva/validation";
import { z } from "zod";
import { supabase } from "@/services/supabase";

export class ChatError extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}
function fail(message: string | undefined): never {
  throw new ChatError(parseOrderError(message) ?? "unknown");
}

async function rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) fail(error.message);
  return data as T;
}

// ───────── conversaciones ─────────
export async function listConversations(): Promise<ConversationRow[]> {
  return z.array(conversationRowSchema).parse(await rpc("list_my_conversations"));
}
export const startConversation = (listingId: string) => rpc<string>("start_conversation", { p_listing: listingId });
export const markRead = (conversationId: string) => rpc("mark_conversation_read", { p_conversation: conversationId });

export const PAGE = 40;
export async function listMessages(conversationId: string, beforeId?: number): Promise<MessageRow[]> {
  let q = supabase.from("messages").select("id, conversation_id, sender_id, kind, body, meta, created_at")
    .eq("conversation_id", conversationId).order("id", { ascending: false }).limit(PAGE);
  if (beforeId) q = q.lt("id", beforeId);
  const { data, error } = await q;
  if (error) fail(error.message);
  return z.array(messageRowSchema).parse(data ?? []); // más recientes primero (lista invertida en la UI)
}
export const sendMessage = (conversationId: string, body: string) => rpc<number>("send_message", { p_conversation: conversationId, p_body: body });

export async function getConversation(id: string): Promise<{ id: string; listing_id: string; buyer_id: string; seller_id: string; community_id: string } | null> {
  const { data, error } = await supabase.from("conversations").select("id, listing_id, buyer_id, seller_id, community_id").eq("id", id).maybeSingle();
  if (error) fail(error.message);
  return data;
}

/** Suscripción Realtime a mensajes nuevos de una conversación (RLS limita a los participantes). */
export function subscribeToMessages(conversationId: string, onInsert: (m: MessageRow) => void): () => void {
  const channel = supabase
    .channel(`messages:${conversationId}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (payload) => {
      const parsed = messageRowSchema.safeParse(payload.new);
      if (parsed.success) onInsert(parsed.data);
    })
    .subscribe();
  return () => void supabase.removeChannel(channel);
}

// ───────── pedidos ─────────
export const requestOrder = (listingId: string, quantity: number, payment: PaymentMethod, note?: string) =>
  rpc<string>("request_order", { p_listing: listingId, p_quantity: quantity, p_payment: payment, p_note: note ?? null });
export const acceptOrder = (id: string) => rpc("accept_order", { p_order: id });
export const declineOrder = (id: string, reason?: string) => rpc("decline_order", { p_order: id, p_reason: reason ?? null });
export const cancelOrder = (id: string, reason?: string) => rpc("cancel_order", { p_order: id, p_reason: reason ?? null });
export const markDelivered = (id: string) => rpc("mark_order_delivered", { p_order: id });
export const confirmReceived = (id: string) => rpc("confirm_order_received", { p_order: id });
export const rateOrder = (id: string, score: number, comment?: string) => rpc("rate_order", { p_order: id, p_score: score, p_comment: comment ?? null });

const ORDER_COLS = "id, community_id, listing_id, conversation_id, buyer_id, seller_id, quantity, unit_price_amount, total_amount, currency, payment_method, note, status, created_at";
export async function listOrdersForConversation(conversationId: string): Promise<OrderRow[]> {
  const { data, error } = await supabase.from("orders").select(ORDER_COLS).eq("conversation_id", conversationId).order("created_at", { ascending: false });
  if (error) fail(error.message);
  return z.array(orderRowSchema).parse(data ?? []);
}
export async function listMyOrders(): Promise<(OrderRow & { listing_title: string })[]> {
  const { data, error } = await supabase.from("orders").select(`${ORDER_COLS}, listing:listings(title)`).order("created_at", { ascending: false }).limit(100);
  if (error) fail(error.message);
  return (data ?? []).map((r: any) => ({ ...orderRowSchema.parse(r), listing_title: r.listing?.title ?? "" }));
}
export async function getOrder(id: string): Promise<OrderRow | null> {
  const { data, error } = await supabase.from("orders").select(ORDER_COLS).eq("id", id).maybeSingle();
  if (error) fail(error.message);
  return data ? orderRowSchema.parse(data) : null;
}
export async function myRatedOrderIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from("ratings").select("order_id").eq("rater_id", userId);
  if (error) fail(error.message);
  return (data ?? []).map((r: any) => r.order_id as string);
}
export async function ratingSummary(userId: string) {
  const rows = z.array(ratingSummarySchema).parse(await rpc("user_rating_summary", { p_user: userId }));
  return rows[0] ?? { average: null, total: 0, completed_sales: 0 };
}

// ───────── moderación ─────────
export const reportListing = (listingId: string, reason: ReportReason, details?: string) =>
  rpc<string>("report_listing", { p_listing: listingId, p_reason: reason, p_details: details ?? null });
export const reportMessage = (messageId: number, reason: ReportReason, details?: string) =>
  rpc<string>("report_message", { p_message: messageId, p_reason: reason, p_details: details ?? null });
export const reportUser = (userId: string, communityId: string, reason: ReportReason, details?: string) =>
  rpc<string>("report_user", { p_user: userId, p_community: communityId, p_reason: reason, p_details: details ?? null });
export const blockUser = (userId: string) => rpc("block_user", { p_user: userId });
export const unblockUser = (userId: string) => rpc("unblock_user", { p_user: userId });
export async function listMyBlocks(): Promise<string[]> {
  const { data, error } = await supabase.from("user_blocks").select("blocked_id");
  if (error) fail(error.message);
  return (data ?? []).map((r: any) => r.blocked_id as string);
}
