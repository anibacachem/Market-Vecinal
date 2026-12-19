import { describe, expect, it } from "vitest";
import { allowedTypesForKind, authorActions, canTransitionListing, formatMoney, isAvailable, isAvailableToday, parseMoneyInput } from "./listing";

const future = new Date(Date.now() + 3600_000).toISOString();
const past = new Date(Date.now() - 3600_000).toISOString();

describe("listing domain", () => {
  it("transiciones", () => {
    expect(canTransitionListing("active", "paused")).toBe(true);
    expect(canTransitionListing("archived", "active")).toBe(false);
    expect(canTransitionListing("draft", "sold")).toBe(false);
  });
  it("acciones del autor según estado", () => {
    expect(authorActions("active")).toEqual(expect.arrayContaining(["paused", "sold", "archived"]));
    expect(authorActions("paused")).toEqual(["active", "archived"]);
    expect(authorActions("draft")).toEqual(["archived"]);
    expect(authorActions("archived")).toEqual([]);
  });
  it("disponibilidad", () => {
    expect(isAvailable({ status: "active", expires_at: future, stock: null })).toBe(true);
    expect(isAvailable({ status: "active", expires_at: future, stock: 0 })).toBe(false);
    expect(isAvailable({ status: "active", expires_at: past, stock: 3 })).toBe(false);
    expect(isAvailable({ status: "paused", expires_at: future, stock: 3 })).toBe(false);
    expect(isAvailableToday({ status: "active", expires_at: future, stock: 1, available_until: future })).toBe(true);
    expect(isAvailableToday({ status: "active", expires_at: future, stock: 1, available_until: null })).toBe(false);
  });
  it("tipos por categoría", () => {
    expect(allowedTypesForKind("service")).toContain("service");
    expect(allowedTypesForKind("food")).toContain("prepared_food");
    expect(allowedTypesForKind("product")).not.toContain("prepared_food");
  });
  it("formatea y parsea dinero en CLP", () => {
    expect(formatMoney(2500, "CLP").replace(/\s/g, " ")).toMatch(/2\.500/);
    expect(parseMoneyInput("$ 2.500", "CLP")).toBe(2500);
    expect(parseMoneyInput("25000", "CLP")).toBe(25000);
    expect(parseMoneyInput("abc", "CLP")).toBeNull();
    expect(parseMoneyInput("12,50", "USD")).toBe(1250);
  });
});
