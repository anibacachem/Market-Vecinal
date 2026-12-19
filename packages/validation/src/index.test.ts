import { describe, expect, it } from "vitest";
import { displayNameSchema, emailSchema, formatInviteCode, inviteCodeSchema, normalizeInviteCode, otpSchema } from "./index";

describe("validation", () => {
  it("normaliza y formatea códigos", () => {
    expect(normalizeInviteCode(" ab12-cd34 ef56 ")).toBe("AB12CD34EF56");
    expect(formatInviteCode("ab12cd34ef56")).toBe("AB12-CD34-EF56");
    expect(formatInviteCode("ab12c")).toBe("AB12-C");
  });
  it("valida códigos de invitación", () => {
    expect(inviteCodeSchema.safeParse("ab12-cd34-ef56").success).toBe(true);
    expect(inviteCodeSchema.safeParse("corto").success).toBe(false);
  });
  it("valida email, otp y nombre", () => {
    expect(emailSchema.parse("  Ana@Mail.COM ")).toBe("ana@mail.com");
    expect(emailSchema.safeParse("nope").success).toBe(false);
    expect(otpSchema.safeParse("123456").success).toBe(true);
    expect(otpSchema.safeParse("12ab56").success).toBe(false);
    expect(displayNameSchema.safeParse("A").success).toBe(false);
  });
});

import { membershipRowSchema, redeemInviteResultSchema } from "./index";

describe("respuestas de comunidades", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  it("parsea éxito y error de redeem_invite", () => {
    expect(redeemInviteResultSchema.safeParse({ membership_id: id, community_id: id, status: "active" }).success).toBe(true);
    expect(redeemInviteResultSchema.safeParse({ error: "invalid_invite" }).success).toBe(true);
    expect(redeemInviteResultSchema.safeParse({ error: "otra" }).success).toBe(false);
  });
  it("acepta membresía con comunidad nula", () => {
    expect(membershipRowSchema.safeParse({ id, role: "member", status: "revoked", community: null }).success).toBe(true);
  });
});
