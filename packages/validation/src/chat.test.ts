import { describe, expect, it } from "vitest";
import { messageBodySchema, orderRequestSchema } from "./chat";

describe("chat y pedidos", () => {
  it("mensaje: recorta y valida largo", () => {
    expect(messageBodySchema.parse("  hola  ")).toBe("hola");
    expect(messageBodySchema.safeParse("   ").success).toBe(false);
    expect(messageBodySchema.safeParse("x".repeat(2001)).success).toBe(false);
  });
  it("pedido: cantidad entera ≥ 1", () => {
    expect(orderRequestSchema.safeParse({ quantity: "2" }).success).toBe(true);
    expect(orderRequestSchema.safeParse({ quantity: "0" }).success).toBe(false);
    expect(orderRequestSchema.safeParse({ quantity: "abc" }).success).toBe(false);
    expect(orderRequestSchema.safeParse({ quantity: "1", note: "x".repeat(501) }).success).toBe(false);
  });
});
