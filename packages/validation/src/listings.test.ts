import { describe, expect, it } from "vitest";
import { listingFormSchema, toListingColumns } from "./listings";

const ok = { title: "Silla de escritorio", type: "used", pricing: "fixed", price: "25.000", condition: "good" } as const;

describe("formulario de publicación", () => {
  it("acepta un producto usado válido y lo convierte a columnas", () => {
    const p = listingFormSchema("product").safeParse(ok);
    expect(p.success).toBe(true);
    const cols = toListingColumns(p.data!, "product");
    expect(cols.price_amount).toBe(25000);
    expect(cols.condition).toBe("good");
    expect(cols.attributes).toEqual({});
  });
  it("precio fijo exige monto > 0; gratis no lleva monto", () => {
    expect(listingFormSchema("product").safeParse({ ...ok, price: "" }).success).toBe(false);
    expect(listingFormSchema("product").safeParse({ ...ok, price: "0" }).success).toBe(false);
    expect(listingFormSchema("product").safeParse({ ...ok, pricing: "free", price: "500" }).success).toBe(false);
    expect(listingFormSchema("product").safeParse({ ...ok, pricing: "free", price: "" }).success).toBe(true);
  });
  it("donación debe ser gratuita; intercambio pide qué se busca; usado pide condición", () => {
    expect(listingFormSchema("product").safeParse({ ...ok, type: "donation" }).success).toBe(false);
    expect(listingFormSchema("product").safeParse({ ...ok, type: "exchange" }).success).toBe(false);
    expect(listingFormSchema("product").safeParse({ ...ok, type: "exchange", exchangeFor: "bicicleta" }).success).toBe(true);
    expect(listingFormSchema("product").safeParse({ ...ok, condition: null }).success).toBe(false);
  });
  it("comida exige ingredientes y declaración de alérgenos", () => {
    const food = { title: "Empanadas de pino", type: "prepared_food", pricing: "fixed", price: "2500" } as const;
    expect(listingFormSchema("food").safeParse(food).success).toBe(false);
    const good = listingFormSchema("food").safeParse({ ...food, ingredients: "harina, pino", allergensDeclared: true, allergens: "gluten, huevo" });
    expect(good.success).toBe(true);
    expect(toListingColumns(good.data!, "food").attributes).toMatchObject({ ingredients: "harina, pino", allergens_declared: true });
  });
  it("servicios guardan atributos propios", () => {
    const p = listingFormSchema("service").safeParse({ title: "Clase de guitarra", type: "service", pricing: "quote", modality: "A domicilio", durationMinutes: "60" });
    expect(p.success).toBe(true);
    expect(toListingColumns(p.data!, "service").attributes).toEqual({ modality: "A domicilio", duration_minutes: 60 });
  });
  it("normaliza etiquetas y stock", () => {
    const p = listingFormSchema("product").safeParse({ ...ok, tags: " Madera, ,OFICINA ", stock: "3" });
    const cols = toListingColumns(p.data!, "product");
    expect(cols.tags).toEqual(["madera", "oficina"]);
    expect(cols.stock).toBe(3);
    expect(listingFormSchema("product").safeParse({ ...ok, stock: "-1" }).success).toBe(false);
  });

  it("alérgeno 'otro' exige descripción", () => {
    const schema = listingFormSchema("food");
    const base = { title: "Torta", type: "prepared_food", pricing: "free", ingredients: "harina", allergensDeclared: true, allergenCodes: ["other"], allergensOther: "" };
    expect(schema.safeParse(base).success).toBe(false);
    expect(schema.safeParse({ ...base, allergensOther: "kiwi" }).success).toBe(true);
  });
});
