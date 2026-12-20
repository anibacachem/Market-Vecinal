import { describe, expect, it } from "vitest";
import { inviteState } from "./invites";

const now = new Date("2026-12-20T00:00:00Z");
const base = { expires_at: "2026-12-25T00:00:00Z", max_uses: 5, uses: 0, revoked_at: null };

describe("inviteState", () => {
  it("vigente", () => expect(inviteState(base, now)).toBe("active"));
  it("revocada tiene prioridad", () => expect(inviteState({ ...base, revoked_at: "2026-12-19T00:00:00Z", uses: 5 }, now)).toBe("revoked"));
  it("vencida", () => expect(inviteState({ ...base, expires_at: "2026-12-19T00:00:00Z" }, now)).toBe("expired"));
  it("agotada", () => expect(inviteState({ ...base, uses: 5 }, now)).toBe("exhausted"));
});
