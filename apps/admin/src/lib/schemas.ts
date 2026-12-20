import { z } from "zod";
import { MODERATION_ACTIONS } from "./moderation-rules";

export const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(200) });

export const resolveSchema = z.object({
  reportId: z.uuid(),
  action: z.enum(MODERATION_ACTIONS),
  note: z.string().trim().max(500).default(""),
  confirmed: z.coerce.boolean().default(false),
});

export const decideSchema = z.object({ membershipId: z.uuid(), communityId: z.uuid(), approve: z.enum(["true", "false"]) });
export const revokeMemberSchema = z.object({ membershipId: z.uuid(), communityId: z.uuid(), reason: z.string().trim().max(200).default("") });
export const roleSchema = z.object({ membershipId: z.uuid(), communityId: z.uuid(), role: z.enum(["member", "leader", "admin"]) });
export const createInviteSchema = z.object({
  communityId: z.uuid(),
  label: z.string().trim().max(60).default(""),
  ttlHours: z.coerce.number().int().min(1).max(24 * 90),
  maxUses: z.coerce.number().int().min(1).max(1000),
});
export const revokeInviteSchema = z.object({ inviteId: z.uuid(), communityId: z.uuid() });
