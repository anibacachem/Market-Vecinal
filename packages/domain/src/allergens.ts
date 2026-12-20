/** Alérgenos de declaración obligatoria más comunes (lista de 14 de uso internacional, vigente también en Chile) + "otro". */
export const ALLERGEN_CODES = [
  "gluten", "crustaceans", "eggs", "fish", "peanuts", "soy", "milk", "tree_nuts",
  "celery", "mustard", "sesame", "sulfites", "lupin", "molluscs", "other",
] as const;
export type AllergenCode = (typeof ALLERGEN_CODES)[number];

export function isAllergenCode(v: string): v is AllergenCode {
  return (ALLERGEN_CODES as readonly string[]).includes(v);
}

/** Texto legible para mostrar al comprador: etiquetas de los códigos elegidos + el texto libre de "otro". */
export function formatAllergens(codes: readonly string[], other: string, labelOf: (c: AllergenCode) => string): string {
  const known = ALLERGEN_CODES.filter((c) => c !== "other" && codes.includes(c)).map(labelOf);
  const extra = codes.includes("other") ? other.trim() : "";
  return [...known, ...(extra ? [extra] : [])].join(", ");
}
