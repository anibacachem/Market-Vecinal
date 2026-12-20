import { createClient } from "@/lib/supabase/server";
import { fetchNames } from "@/lib/profiles";
import { PAGE_SIZE, statusesFor, type ReportFilters } from "@/lib/report-filters";

export type ReportRow = {
  id: string; community_id: string; target_type: "listing" | "user" | "message"; reason: string; status: string;
  created_at: string; communities: { name: string } | null;
};

export type ReportDetail = ReportRow & {
  reporter_id: string | null; target_user_id: string | null; listing_id: string | null; details: string | null;
  snapshot: unknown; resolution_note: string | null; resolved_at: string | null; resolved_by: string | null;
  reporterName: string | null; targetName: string | null; resolverName: string | null;
};

export async function listReports(filters: ReportFilters) {
  const supabase = await createClient();
  let q = supabase
    .from("reports")
    .select("id, community_id, target_type, reason, status, created_at, communities(name)", { count: "exact" })
    .order("created_at", { ascending: true }) // más antiguos primero
    .range((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1);
  const statuses = statusesFor(filters.status);
  if (statuses) q = q.in("status", statuses);
  if (filters.target) q = q.eq("target_type", filters.target);
  if (filters.community) q = q.eq("community_id", filters.community);
  const { data, count, error } = await q;
  return { rows: (data ?? []) as unknown as ReportRow[], total: count ?? 0, error: error?.message ?? null };
}

export async function listCommunityOptions() {
  const supabase = await createClient();
  const { data } = await supabase.from("communities").select("id, name").order("name");
  return (data ?? []) as { id: string; name: string }[];
}

export async function getReport(id: string): Promise<ReportDetail | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reports")
    .select("id, community_id, target_type, reason, status, created_at, reporter_id, target_user_id, listing_id, details, snapshot, resolution_note, resolved_at, resolved_by, communities(name)")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const r = data as unknown as ReportRow & Omit<ReportDetail, keyof ReportRow | "reporterName" | "targetName" | "resolverName">;
  const names = await fetchNames(supabase, [r.reporter_id, r.target_user_id, r.resolved_by]);
  return {
    ...r,
    reporterName: r.reporter_id ? (names.get(r.reporter_id) ?? null) : null,
    targetName: r.target_user_id ? (names.get(r.target_user_id) ?? null) : null,
    resolverName: r.resolved_by ? (names.get(r.resolved_by) ?? null) : null,
  };
}
