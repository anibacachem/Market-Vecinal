import { describe, expect, it } from "vitest";
import { availableActions, isDestructive, validateResolve } from "./moderation-rules";

describe("moderation-rules", () => {
  it("marca como destructivas retirar y revocar", () => {
    expect(isDestructive("remove_listing")).toBe(true);
    expect(isDestructive("revoke_member")).toBe(true);
    expect(isDestructive("warn")).toBe(false);
  });
  it("retirar publicación solo aplica a publicaciones", () => {
    expect(availableActions("message", true)).not.toContain("remove_listing");
    expect(availableActions("listing", true)).toContain("remove_listing");
  });
  it("revocar exige persona objetivo", () => {
    expect(availableActions("listing", false)).not.toContain("revoke_member");
  });
  it("exige nota y confirmación en destructivas", () => {
    expect(validateResolve({ action: "revoke_member", note: " ", confirmed: true })).toBe("common.noteRequired");
    expect(validateResolve({ action: "revoke_member", note: "acoso", confirmed: false })).toBe("moderation.confirmDestructive");
    expect(validateResolve({ action: "revoke_member", note: "acoso", confirmed: true })).toBeNull();
    expect(validateResolve({ action: "dismiss", note: "", confirmed: false })).toBeNull();
  });
});
