/** Reglas de pedidos/reservas (D6/D7). Espejo de la BD: manda el servidor; esto solo decide qué botones mostrar. */
export const ORDER_STATUSES = ["requested", "accepted", "delivered", "completed", "rejected", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["cash", "transfer", "external_link", "free", "exchange"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type OrderRole = "buyer" | "seller";
export type OrderAction = "accept" | "decline" | "cancel" | "mark_delivered" | "confirm_received" | "rate";

export const OPEN_ORDER_STATUSES: readonly OrderStatus[] = ["requested", "accepted", "delivered"];
export const isOpenOrder = (s: OrderStatus) => OPEN_ORDER_STATUSES.includes(s);

/** Acciones disponibles según rol y estado (el vendedor no cancela un pedido solo solicitado: lo rechaza). */
export function orderActions(status: OrderStatus, role: OrderRole, alreadyRated = false): OrderAction[] {
  switch (status) {
    case "requested": return role === "seller" ? ["accept", "decline"] : ["cancel"];
    case "accepted": return role === "seller" ? ["mark_delivered", "cancel"] : ["cancel"];
    case "delivered": return role === "buyer" ? ["confirm_received"] : [];
    case "completed": return alreadyRated ? [] : ["rate"];
    default: return [];
  }
}

/** Métodos de pago ofrecibles al pedir, según el tipo de precio (nunca se mueve dinero en la app). */
export function paymentMethodsFor(pricing: "fixed" | "free" | "negotiable" | "quote", type: string): PaymentMethod[] {
  if (type === "exchange") return ["exchange"];
  if (pricing === "free") return ["free"];
  return ["cash", "transfer", "external_link"];
}

/** Códigos de error que el servidor devuelve (RAISE EXCEPTION) y la app traduce. */
export const ORDER_ERRORS = [
  "own_listing", "order_exists", "listing_unavailable", "insufficient_stock", "invalid_quantity", "invalid_state",
  "blocked", "rate_limited", "forbidden", "not_found", "already_rated", "invalid_score", "invalid_message",
  "own_content", "already_reported",
] as const;
export type OrderError = (typeof ORDER_ERRORS)[number];
export function parseOrderError(message: string | undefined): OrderError | null {
  return ORDER_ERRORS.find((c) => message?.includes(c)) ?? null;
}

export const REPORT_REASONS = ["spam", "inappropriate", "prohibited_item", "scam", "harassment", "false_info", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const MODERATION_ACTIONS = ["dismiss", "warn", "remove_listing", "revoke_member"] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];
