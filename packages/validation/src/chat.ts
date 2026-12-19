import { ORDER_STATUSES, PAYMENT_METHODS } from "@nuva/domain";
import { z } from "zod";

export const messageBodySchema = z.string().trim().min(1, "Escribe un mensaje").max(2000, "Máximo 2000 caracteres");

export const conversationRowSchema = z.object({
  id: z.uuid(),
  community_id: z.uuid(),
  listing_id: z.uuid(),
  listing_title: z.string(),
  counterpart_id: z.uuid(),
  counterpart_name: z.string(),
  i_am_seller: z.boolean(),
  last_message_at: z.string(),
  last_body: z.string().nullable(),
  last_kind: z.string().nullable(),
  unread: z.number(),
  open_order_status: z.enum(ORDER_STATUSES).nullable(),
});
export type ConversationRow = z.infer<typeof conversationRowSchema>;

export const messageRowSchema = z.object({
  id: z.number(),
  conversation_id: z.uuid(),
  sender_id: z.uuid().nullable(),
  kind: z.enum(["text", "system"]),
  body: z.string(),
  meta: z.record(z.string(), z.unknown()),
  created_at: z.string(),
});
export type MessageRow = z.infer<typeof messageRowSchema>;

export const orderRowSchema = z.object({
  id: z.uuid(),
  community_id: z.uuid(),
  listing_id: z.uuid(),
  conversation_id: z.uuid(),
  buyer_id: z.uuid(),
  seller_id: z.uuid(),
  quantity: z.number(),
  unit_price_amount: z.number().nullable(),
  total_amount: z.number().nullable(),
  currency: z.string(),
  payment_method: z.enum(PAYMENT_METHODS),
  note: z.string().nullable(),
  status: z.enum(ORDER_STATUSES),
  created_at: z.string(),
});
export type OrderRow = z.infer<typeof orderRowSchema>;

export const ratingSummarySchema = z.object({
  average: z.union([z.string(), z.number()]).nullable(),
  total: z.number(),
  completed_sales: z.number(),
});

export const orderRequestSchema = z.object({
  quantity: z.string().trim().regex(/^\d{1,3}$/, "Ingresa un número").refine((v) => Number(v) >= 1, "Mínimo 1"),
  note: z.string().trim().max(500, "Máximo 500 caracteres").optional().default(""),
});
