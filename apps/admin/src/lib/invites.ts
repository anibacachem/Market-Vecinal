export type InviteRow = { expires_at: string; max_uses: number; uses: number; revoked_at: string | null };
export type InviteState = "active" | "revoked" | "expired" | "exhausted";

export function inviteState(i: InviteRow, now: Date = new Date()): InviteState {
  if (i.revoked_at) return "revoked";
  if (new Date(i.expires_at) <= now) return "expired";
  if (i.uses >= i.max_uses) return "exhausted";
  return "active";
}
