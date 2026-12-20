import { describe, expect, it } from "vitest";
import { canRevokeMember, deriveAccess } from "./roles";

describe("deriveAccess", () => {
  it("sin roles no hay acceso", () => {
    expect(deriveAccess(false, [{ community_id: "a", role: "member", status: "active" }]).hasAccess).toBe(false);
  });
  it("ignora liderazgos no activos", () => {
    expect(deriveAccess(false, [{ community_id: "a", role: "leader", status: "revoked" }]).hasAccess).toBe(false);
  });
  it("líder activo tiene acceso a su comunidad", () => {
    const a = deriveAccess(false, [{ community_id: "a", role: "leader", status: "active" }]);
    expect(a).toMatchObject({ hasAccess: true, primaryRole: "leader", moderatedCommunityIds: ["a"] });
  });
  it("admin de plataforma tiene prioridad", () => {
    expect(deriveAccess(true, []).primaryRole).toBe("platform");
  });
});

describe("canRevokeMember", () => {
  const base = { isPlatformAdmin: false, isSelf: false };
  it("líder solo revoca miembros", () => {
    expect(canRevokeMember({ ...base, actorRole: "leader", targetRole: "member" })).toBe(true);
    expect(canRevokeMember({ ...base, actorRole: "leader", targetRole: "leader" })).toBe(false);
  });
  it("nadie se revoca a sí mismo salvo plataforma", () => {
    expect(canRevokeMember({ ...base, actorRole: "admin", targetRole: "admin", isSelf: true })).toBe(false);
  });
});
