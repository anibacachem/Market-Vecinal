import { describe, expect, it } from "vitest";
import { parseSnapshot } from "./snapshot";

describe("parseSnapshot", () => {
  it("lee evidencia de publicación", () => {
    expect(parseSnapshot("listing", { title: "Bici", description: "d", type: "product", status: "active" }))
      .toEqual({ kind: "listing", title: "Bici", description: "d", type: "product", status: "active" });
  });
  it("lee contexto de mensajes", () => {
    const s = parseSnapshot("message", { context: [{ id: 1, sender: "u1", kind: "text", body: "hola", at: "2026-12-19T10:00:00Z" }] });
    expect(s.kind === "message" && s.messages).toHaveLength(1);
  });
  it("evidencia vacía o corrupta no rompe", () => {
    expect(parseSnapshot("listing", {})).toEqual({ kind: "empty" });
    expect(parseSnapshot("message", { context: "mal" })).toEqual({ kind: "empty" });
    expect(parseSnapshot("user", null)).toEqual({ kind: "empty" });
  });
});
