import { parseBackendError, type BackendError } from "@nuva/domain";
import { inviteCodeSchema, membershipRowSchema, redeemInviteResultSchema, type MembershipRow, type RedeemInviteResult } from "@nuva/validation";
import { z } from "zod";
import { supabase } from "@/services/supabase";

/** Error de negocio con código estable para mapear a un mensaje traducido. */
export class BackendFailure extends Error {
  constructor(public readonly code: BackendError | "unknown") {
    super(code);
  }
}

export async function listMyMemberships(): Promise<MembershipRow[]> {
  // Las reglas de lectura dejan ver membresías de vecinos de la misma comunidad: se filtra por el usuario actual.
  const { data: auth } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("memberships")
    .select("id, role, status, community:communities(id, name, type, city, currency)")
    .eq("user_id", auth.user?.id ?? "")
    .order("created_at", { ascending: false });
  if (error) throw new BackendFailure(parseBackendError(error.message) ?? "unknown");
  return z.array(membershipRowSchema).parse(data);
}

/** Canjea un código. Lanza BackendFailure si el backend rechaza; devuelve el resultado si es válido. */
export async function redeemInvite(rawCode: string): Promise<Extract<RedeemInviteResult, { status: string }>> {
  const parsed = inviteCodeSchema.safeParse(rawCode);
  if (!parsed.success) throw new BackendFailure("invalid_invite");

  const { data, error } = await supabase.rpc("redeem_invite", { p_code: parsed.data });
  if (error) throw new BackendFailure(parseBackendError(error.message) ?? "unknown");

  const result = redeemInviteResultSchema.parse(data);
  if ("error" in result) throw new BackendFailure(result.error);
  return result;
}

export async function leaveCommunity(communityId: string): Promise<void> {
  const { error } = await supabase.rpc("leave_community", { p_community: communityId });
  if (error) throw new BackendFailure(parseBackendError(error.message) ?? "unknown");
}

// ───────────────────────── Gestión para líderes y administradores ─────────────────────────
const memberSchema = z.object({
  membership_id: z.string().uuid(), user_id: z.string().uuid(), display_name: z.string(),
  role: z.enum(["member", "leader", "admin"]), status: z.enum(["pending", "active"]), requested_at: z.string(),
});
export type CommunityMember = z.infer<typeof memberSchema>;

export async function listCommunityMembers(communityId: string): Promise<CommunityMember[]> {
  const { data, error } = await supabase.rpc("list_community_members", { p_community: communityId });
  if (error) throw new BackendFailure(parseBackendError(error.message) ?? "unknown");
  return z.array(memberSchema).parse(data ?? []);
}

export async function decideMembership(membershipId: string, approve: boolean): Promise<void> {
  const { error } = await supabase.rpc("decide_membership", { p_membership: membershipId, p_approve: approve });
  if (error) throw new BackendFailure(parseBackendError(error.message) ?? "unknown");
}

export async function revokeMembership(membershipId: string): Promise<void> {
  const { error } = await supabase.rpc("revoke_membership", { p_membership: membershipId, p_reason: "leader" });
  if (error) throw new BackendFailure(parseBackendError(error.message) ?? "unknown");
}

export async function createInvite(communityId: string): Promise<{ code: string; expires_at: string }> {
  const { data, error } = await supabase.rpc("create_invite", { p_community: communityId, p_ttl_hours: 168, p_max_uses: 50 });
  if (error) throw new BackendFailure(parseBackendError(error.message) ?? "unknown");
  return z.object({ code: z.string(), expires_at: z.string() }).parse(data);
}
