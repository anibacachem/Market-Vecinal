import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/services/supabase", () => ({ supabase: { rpc, from: vi.fn() } }));

import { BackendFailure, redeemInvite } from "./repository";

const id = "11111111-1111-4111-8111-111111111111";
beforeEach(() => rpc.mockReset());

describe("redeemInvite", () => {
  it("normaliza el código antes de enviarlo", async () => {
    rpc.mockResolvedValue({ data: { membership_id: id, community_id: id, status: "active" }, error: null });
    await redeemInvite(" ab12-cd34 ef56 ");
    expect(rpc).toHaveBeenCalledWith("redeem_invite", { p_code: "AB12CD34EF56" });
  });
  it("rechaza sin llamar al backend si el formato es inválido", async () => {
    await expect(redeemInvite("corto")).rejects.toMatchObject({ code: "invalid_invite" });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("convierte {error} del backend en BackendFailure", async () => {
    rpc.mockResolvedValue({ data: { error: "membership_blocked" }, error: null });
    await expect(redeemInvite("AB12CD34EF56")).rejects.toEqual(new BackendFailure("membership_blocked"));
  });
  it("mapea errores de Postgres a códigos conocidos", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "too_many_attempts" } });
    await expect(redeemInvite("AB12CD34EF56")).rejects.toMatchObject({ code: "too_many_attempts" });
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    await expect(redeemInvite("AB12CD34EF56")).rejects.toMatchObject({ code: "unknown" });
  });
  it("falla si la respuesta no cumple el contrato", async () => {
    rpc.mockResolvedValue({ data: { foo: 1 }, error: null });
    await expect(redeemInvite("AB12CD34EF56")).rejects.toThrow();
  });
});
