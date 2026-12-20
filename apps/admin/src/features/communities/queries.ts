import { createClient } from "@/lib/supabase/server";
import { fetchNames } from "@/lib/profiles";
import type { CommunityRole } from "@/lib/roles";

export type CommunityRow = {
  id: string; name: string; type: string; status: string; city: string | null; plan: string;
  unit_count: number | null; requires_approval: boolean; description: string | null;
};
export type MemberRow = {
  id: string; user_id: string; role: CommunityRole; status: string; requested_at: string; decided_at: string | null; name: string | null;
};
export type InviteListRow = {
  id: string; label: string | null; expires_at: string; max_uses: number; uses: number; revoked_at: string | null; created_at: string;
};

const COMMUNITY_COLS = "id, name, type, status, city, plan, unit_count, requires_approval, description";

export async function listCommunities() {
  const supabase = await createClient();
  const { data: communities } = await supabase.from("communities").select(COMMUNITY_COLS).order("name");
  const list = (communities ?? []) as CommunityRow[];
  const { data: mems } = await supabase.from("memberships").select("community_id, status").in("status", ["active", "pending"]);
  const counts = new Map<string, { active: number; pending: number }>();
  for (const m of mems ?? []) {
    const c = counts.get(m.community_id as string) ?? { active: 0, pending: 0 };
    if (m.status === "active") c.active++; else c.pending++;
    counts.set(m.community_id as string, c);
  }
  return list.map((c) => ({ ...c, active: counts.get(c.id)?.active ?? 0, pending: counts.get(c.id)?.pending ?? 0 }));
}

export async function getCommunity(id: string) {
  const supabase = await createClient();
  const { data: community } = await supabase.from("communities").select(COMMUNITY_COLS).eq("id", id).maybeSingle();
  if (!community) return null;

  const [{ data: mems }, { data: invites }] = await Promise.all([
    supabase.from("memberships").select("id, user_id, role, status, requested_at, decided_at").eq("community_id", id).order("requested_at", { ascending: false }),
    supabase.from("community_invites").select("id, label, expires_at, max_uses, uses, revoked_at, created_at").eq("community_id", id).order("created_at", { ascending: false }),
  ]);
  const rows = (mems ?? []) as Omit<MemberRow, "name">[];
  const names = await fetchNames(supabase, rows.map((m) => m.user_id));
  return {
    community: community as CommunityRow,
    members: rows.map((m) => ({ ...m, name: names.get(m.user_id) ?? null })) as MemberRow[],
    invites: (invites ?? []) as InviteListRow[],
  };
}
