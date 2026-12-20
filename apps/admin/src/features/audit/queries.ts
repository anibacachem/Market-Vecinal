import { createClient } from "@/lib/supabase/server";
import { fetchNames } from "@/lib/profiles";
import { PAGE_SIZE } from "@/lib/report-filters";

export type ModerationActionRow = {
  id: number; action: string; note: string | null; created_at: string; actor_id: string | null;
  community_id: string; communities: { name: string } | null; actorName: string | null;
};

/**
 * audit_logs no tiene política SELECT (nadie del cliente puede leerla), así que el panel
 * muestra moderation_actions, que sí es legible por líderes/admins de la comunidad.
 */
export async function listModerationActions(page: number) {
  const supabase = await createClient();
  const { data, count, error } = await supabase
    .from("moderation_actions")
    .select("id, action, note, created_at, actor_id, community_id, communities(name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const rows = (data ?? []) as unknown as Omit<ModerationActionRow, "actorName">[];
  const names = await fetchNames(supabase, rows.map((r) => r.actor_id));
  return {
    rows: rows.map((r) => ({ ...r, actorName: r.actor_id ? (names.get(r.actor_id) ?? null) : null })),
    total: count ?? 0,
    error: error?.message ?? null,
  };
}
