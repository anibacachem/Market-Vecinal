import { describe, expect, it } from "vitest";
import { canManageMembers, canRevoke, canTransition, grantsAccess, parseBackendError } from "./index";

describe("membership domain", () => {
  it("solo 'active' da acceso", () => {
    expect(grantsAccess("active")).toBe(true);
    for (const s of ["pending", "rejected", "suspended", "revoked", "expired"] as const) {
      expect(grantsAccess(s)).toBe(false);
    }
  });
  it("transiciones válidas e inválidas", () => {
    expect(canTransition("pending", "active")).toBe(true);
    expect(canTransition("revoked", "active")).toBe(false);
    expect(canTransition("rejected", "active")).toBe(false);
  });
  it("roles", () => {
    expect(canManageMembers("member")).toBe(false);
    expect(canManageMembers("leader")).toBe(true);
    expect(canRevoke("leader", "admin")).toBe(false);
    expect(canRevoke("leader", "member")).toBe(true);
    expect(canRevoke("admin", "leader")).toBe(true);
  });
  it("parsea errores del backend", () => {
    expect(parseBackendError("error: too_many_attempts")).toBe("too_many_attempts");
    expect(parseBackendError("boom")).toBeNull();
    expect(parseBackendError(null)).toBeNull();
  });
});
