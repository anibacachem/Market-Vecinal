import { describe, expect, it } from "vitest";
import { formatAllergens, isAllergenCode } from "./allergens";

describe("alérgenos", () => {
  const label = (c: string) => c.toUpperCase();
  it("suma los elegidos en orden estable y añade 'otro'", () => {
    expect(formatAllergens(["milk", "gluten", "other"], " kiwi ", label)).toBe("GLUTEN, MILK, kiwi");
  });
  it("ignora el texto libre si 'otro' no está marcado", () => {
    expect(formatAllergens(["eggs"], "kiwi", label)).toBe("EGGS");
  });
  it("valida códigos", () => {
    expect(isAllergenCode("sesame")).toBe(true);
    expect(isAllergenCode("nope")).toBe(false);
  });
});
