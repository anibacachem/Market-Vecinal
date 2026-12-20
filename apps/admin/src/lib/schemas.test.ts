import { describe, expect, it } from "vitest";
import { createInviteSchema, resolveSchema } from "./schemas";

const id = "123e4567-e89b-42d3-a456-426614174000";
describe("schemas", () => {
  it("resolveSchema rechaza acciones fuera del enum", () => {
    expect(resolveSchema.safeParse({ reportId: id, action: "delete_all" }).success).toBe(false);
    expect(resolveSchema.safeParse({ reportId: id, action: "warn" }).success).toBe(true);
  });
  it("createInviteSchema acota vigencia y usos", () => {
    expect(createInviteSchema.safeParse({ communityId: id, ttlHours: "0", maxUses: "5" }).success).toBe(false);
    expect(createInviteSchema.safeParse({ communityId: id, ttlHours: "48", maxUses: "5000" }).success).toBe(false);
    expect(createInviteSchema.safeParse({ communityId: id, ttlHours: "48", maxUses: "5" }).success).toBe(true);
  });
});
