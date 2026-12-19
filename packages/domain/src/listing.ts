/** Reglas de dominio del catálogo. Espejo de la BD (la BD manda: ver migración 0002). */
export const CATEGORY_KINDS = ["product", "food", "service"] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

export const LISTING_TYPES = ["new", "used", "prepared_food", "service", "donation", "exchange"] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

export const LISTING_PRICINGS = ["fixed", "free", "negotiable", "quote"] as const;
export type ListingPricing = (typeof LISTING_PRICINGS)[number];

export const LISTING_CONDITIONS = ["new", "like_new", "good", "fair"] as const;
export type ListingCondition = (typeof LISTING_CONDITIONS)[number];

export const LISTING_STATUSES = [
  "draft", "pending_review", "active", "paused", "reserved", "sold", "out_of_stock", "expired", "rejected", "archived",
] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const MAX_PHOTOS = 8;

/** Tipos de publicación permitidos según el tipo de categoría. */
export function allowedTypesForKind(kind: CategoryKind): readonly ListingType[] {
  switch (kind) {
    case "food": return ["prepared_food", "new", "donation"];
    case "service": return ["service", "donation"];
    default: return ["used", "new", "donation", "exchange"];
  }
}

const TRANSITIONS: Record<ListingStatus, readonly ListingStatus[]> = {
  draft: ["active", "archived"],
  active: ["paused", "reserved", "sold", "out_of_stock", "archived", "expired"],
  paused: ["active", "archived"],
  reserved: ["active", "sold", "archived"],
  sold: ["active", "archived"],
  out_of_stock: ["active", "paused", "archived", "expired"],
  expired: ["active", "archived"],
  rejected: ["draft", "archived"],
  pending_review: [],
  archived: [],
};

export function canTransitionListing(from: ListingStatus, to: ListingStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Acciones que el autor puede pedir desde la UI (el servidor las valida igualmente). */
export function authorActions(status: ListingStatus): ListingStatus[] {
  const manual: ListingStatus[] = ["paused", "active", "sold", "archived"];
  return manual.filter((s) => s !== "active" || status !== "draft").filter((s) => canTransitionListing(status, s));
}

/** ¿Debe mostrarse como disponible para comprar? */
export function isAvailable(l: { status: ListingStatus; expires_at: string | null; stock: number | null }, now = new Date()): boolean {
  if (l.status !== "active") return false;
  if (l.stock !== null && l.stock <= 0) return false;
  return l.expires_at !== null && new Date(l.expires_at) > now;
}

export function isAvailableToday(l: { available_until: string | null } & Parameters<typeof isAvailable>[0], now = new Date()): boolean {
  return isAvailable(l, now) && l.available_until !== null && new Date(l.available_until) > now;
}

/** Dígitos decimales de una moneda ISO 4217 (CLP = 0, USD = 2). */
export function currencyDigits(currency: string): number {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/** Monto en unidades menores → texto con moneda. Nunca usa floats para guardar, solo para mostrar. */
export function formatMoney(amountMinor: number, currency: string, locale = "es-CL"): string {
  const digits = currencyDigits(currency);
  return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits })
    .format(amountMinor / 10 ** digits);
}

/** Texto ingresado por el usuario ("2.500", "2500", "$ 2.500") → unidades menores, o null si es inválido. */
export function parseMoneyInput(input: string, currency: string): number | null {
  const digits = currencyDigits(currency);
  const cleaned = input.replace(/[^\d,.]/g, "");
  if (!cleaned) return null;
  if (digits === 0) {
    const onlyDigits = cleaned.replace(/[.,]/g, "");
    return /^\d+$/.test(onlyDigits) ? Number(onlyDigits) : null;
  }
  const normalized = cleaned.replace(/\./g, "").replace(",", ".");
  const n = Number(normalized);
  return Number.isFinite(n) ? Math.round(n * 10 ** digits) : null;
}
