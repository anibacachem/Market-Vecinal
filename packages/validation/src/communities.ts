import { z } from "zod";

/** Respuesta de public.redeem_invite: éxito o error de negocio (no se lanza, ver migración). */
export const redeemInviteResultSchema = z.union([
  z.object({
    membership_id: z.uuid(),
    community_id: z.uuid(),
    status: z.enum(["pending", "active"]),
  }),
  z.object({ error: z.enum(["invalid_invite", "membership_blocked"]) }),
]);
export type RedeemInviteResult = z.infer<typeof redeemInviteResultSchema>;

export const membershipStatusSchema = z.enum(["pending", "active", "rejected", "suspended", "revoked", "expired"]);
export const membershipRoleSchema = z.enum(["member", "leader", "admin"]);

/** Fila de memberships con su comunidad embebida (la comunidad puede ser null si RLS la oculta). */
export const membershipRowSchema = z.object({
  id: z.uuid(),
  role: membershipRoleSchema,
  status: membershipStatusSchema,
  community: z
    .object({
      id: z.uuid(),
      name: z.string(),
      type: z.string(),
      city: z.string().nullable(),
      currency: z.string(),
    })
    .nullable(),
});
export type MembershipRow = z.infer<typeof membershipRowSchema>;
