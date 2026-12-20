import { describe, expect, it } from "vitest";
import { translateServerError } from "./errors";
import { esCL } from "@/messages/es-CL";

describe("translateServerError", () => {
  it("traduce códigos conocidos por mensaje", () => {
    expect(translateServerError({ message: "forbidden" })).toBe(esCL.errors.forbidden);
    expect(translateServerError({ message: "invalid_state" })).toBe(esCL.errors.invalid_state);
    expect(translateServerError({ message: "cannot_decide_own" })).toBe(esCL.errors.cannot_decide_own);
  });
  it("usa el código SQLSTATE si el mensaje no es conocido", () => {
    expect(translateServerError({ message: "x", code: "42501" })).toBe(esCL.errors.forbidden);
    expect(translateServerError({ message: "x", code: "P0002" })).toBe(esCL.errors.not_found);
  });
  it("no filtra mensajes internos desconocidos", () => {
    expect(translateServerError({ message: "relation foo secret" })).toBe(esCL.errors.unknown);
    expect(translateServerError(null)).toBe(esCL.errors.unknown);
  });
});
