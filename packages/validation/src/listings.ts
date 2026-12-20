import { LISTING_CONDITIONS, LISTING_PRICINGS, LISTING_TYPES, parseMoneyInput, type CategoryKind } from "@nuva/domain";
import { z } from "zod";

export const categorySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  kind: z.enum(["product", "food", "service"]),
  name: z.string(),
});
export type Category = z.infer<typeof categorySchema>;

export const listingRowSchema = z.object({
  id: z.uuid(),
  community_id: z.uuid(),
  author_id: z.uuid(),
  category_id: z.uuid(),
  extra_category_ids: z.array(z.uuid()).default([]),
  type: z.enum(LISTING_TYPES),
  title: z.string(),
  description: z.string().nullable(),
  pricing: z.enum(LISTING_PRICINGS),
  price_amount: z.number().nullable(),
  currency: z.string(),
  condition: z.enum(LISTING_CONDITIONS).nullable(),
  stock: z.number().nullable(),
  tags: z.array(z.string()),
  attributes: z.record(z.string(), z.unknown()),
  status: z.enum(["draft", "pending_review", "active", "paused", "reserved", "sold", "out_of_stock", "expired", "rejected", "archived"]),
  available_until: z.string().nullable(),
  published_at: z.string().nullable(),
  expires_at: z.string().nullable(),
  created_at: z.string(),
  listing_media: z.array(z.object({ path: z.string(), position: z.number() })).optional(),
});
export type ListingRow = z.infer<typeof listingRowSchema>;

export const publishResultErrors = ["photo_required", "food_declaration_required", "invalid_state", "out_of_stock", "forbidden", "not_found"] as const;

/** Formulario de publicación. El esquema depende del tipo de categoría (dinámico). */
const base = z.object({
  title: z.string().trim().min(3, "Mínimo 3 caracteres").max(80, "Máximo 80 caracteres"),
  description: z.string().trim().max(2000, "Máximo 2000 caracteres").optional().default(""),
  type: z.enum(LISTING_TYPES),
  pricing: z.enum(LISTING_PRICINGS),
  price: z.string().trim().optional().default(""),
  stock: z.string().trim().optional().default(""),
  condition: z.enum(LISTING_CONDITIONS).nullable().optional().default(null),
  tags: z.string().trim().optional().default(""),
  // alimentos
  ingredients: z.string().trim().max(500).optional().default(""),
  allergens: z.string().trim().max(400).optional().default(""),
  allergenCodes: z.array(z.string()).optional().default([]),
  allergensOther: z.string().trim().max(100).optional().default(""),
  allergensDeclared: z.boolean().optional().default(false),
  madeToOrder: z.boolean().optional().default(false),
  // servicios
  modality: z.string().trim().max(120).optional().default(""),
  schedule: z.string().trim().max(200).optional().default(""),
  durationMinutes: z.string().trim().optional().default(""),
  // donación / intercambio
  pickup: z.string().trim().max(200).optional().default(""),
  exchangeFor: z.string().trim().max(200).optional().default(""),
});
export type ListingFormInput = z.input<typeof base>;
export type ListingFormValues = z.output<typeof base>;

export function listingFormSchema(kind: CategoryKind, currency = "CLP") {
  return base.superRefine((v, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    const price = parseMoneyInput(v.price, currency);
    if (v.type === "donation" && v.pricing !== "free") issue("pricing", "Una donación debe ser gratuita");
    if (v.pricing === "fixed" && (price === null || price <= 0)) issue("price", "Ingresa un precio mayor a 0");
    if (v.pricing === "free" && v.price !== "") issue("price", "Una publicación gratuita no lleva precio");
    if (v.stock !== "" && !/^\d{1,5}$/.test(v.stock)) issue("stock", "Ingresa un número entero");
    if (v.durationMinutes !== "" && !/^\d{1,4}$/.test(v.durationMinutes)) issue("durationMinutes", "Ingresa minutos como número");
    if (kind === "food") {
      if (v.ingredients === "") issue("ingredients", "Indica los ingredientes");
      if (v.allergenCodes.includes("other") && v.allergensOther === "") issue("allergensOther", "Escribe cuál es el otro alérgeno");
      if (!v.allergensDeclared) issue("allergensDeclared", "Debes declarar los alérgenos (o que no tiene)");
    }
    if (v.type === "exchange" && v.exchangeFor === "") issue("exchangeFor", "Indica qué buscas a cambio");
    if (v.type === "used" && v.condition === null) issue("condition", "Indica el estado del producto");
  });
}

/** Valores del formulario → columnas de `listings` (dinero en unidades menores). */
export function toListingColumns(v: ListingFormValues, kind: CategoryKind, currency = "CLP") {
  const attributes: Record<string, unknown> = {};
  if (kind === "food") {
    attributes.ingredients = v.ingredients;
    attributes.allergens = v.allergens;
    attributes.allergen_codes = v.allergenCodes;
    attributes.allergens_other = v.allergenCodes.includes("other") ? v.allergensOther : "";
    attributes.allergens_declared = v.allergensDeclared;
    attributes.made_to_order = v.madeToOrder;
  }
  if (kind === "service") {
    if (v.modality) attributes.modality = v.modality;
    if (v.schedule) attributes.schedule = v.schedule;
    if (v.durationMinutes) attributes.duration_minutes = Number(v.durationMinutes);
  }
  if (v.type === "donation" && v.pickup) attributes.pickup = v.pickup;
  if (v.type === "exchange") attributes.exchange_for = v.exchangeFor;

  return {
    type: v.type,
    title: v.title,
    description: v.description === "" ? null : v.description,
    pricing: v.pricing,
    price_amount: v.pricing === "fixed" ? parseMoneyInput(v.price, currency) : v.pricing === "negotiable" && v.price !== "" ? parseMoneyInput(v.price, currency) : null,
    condition: v.type === "used" ? v.condition : null,
    stock: v.stock === "" ? null : Number(v.stock),
    tags: v.tags === "" ? [] : v.tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 10),
    attributes,
  };
}
