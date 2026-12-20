import { z } from "zod";
import { supabase } from "@/services/supabase";

export class WantedError extends Error {
  constructor(public readonly code: string) { super(code); }
}
const CODES = ["limit_reached", "already_responded", "own_content", "invalid_state", "invalid_listing", "invalid_title", "invalid_message", "blocked", "rate_limited", "not_found", "forbidden"];
function fail(message: string): never {
  throw new WantedError(CODES.find((c) => message.includes(c)) ?? "default");
}

const postSchema = z.object({
  id: z.string().uuid(), community_id: z.string().uuid(), author_id: z.string().uuid(),
  title: z.string(), description: z.string().nullable(), status: z.enum(["open", "resolved", "cancelled"]),
  expires_at: z.string(), created_at: z.string(),
});
export type WantedPost = z.infer<typeof postSchema> & { authorName: string };

const responseSchema = z.object({
  id: z.string().uuid(), post_id: z.string().uuid(), responder_id: z.string().uuid(),
  message: z.string(), listing_id: z.string().uuid().nullable(), created_at: z.string(),
});
export type WantedResponse = z.infer<typeof responseSchema> & { responderName: string; listingTitle: string | null };

async function names(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data } = await supabase.from("profiles").select("id, display_name").in("id", [...new Set(ids)]);
  return new Map((data ?? []).map((p: any) => [p.id as string, (p.display_name as string) || ""]));
}

export async function listWanted(communityId: string): Promise<WantedPost[]> {
  const { data, error } = await supabase.from("wanted_posts").select("*").eq("community_id", communityId)
    .eq("status", "open").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(50);
  if (error) fail(error.message);
  const rows = z.array(postSchema).parse(data ?? []);
  const n = await names(rows.map((r) => r.author_id));
  return rows.map((r) => ({ ...r, authorName: n.get(r.author_id) ?? "" }));
}

export async function getWanted(id: string): Promise<WantedPost | null> {
  const { data, error } = await supabase.from("wanted_posts").select("*").eq("id", id).maybeSingle();
  if (error) fail(error.message);
  if (!data) return null;
  const row = postSchema.parse(data);
  return { ...row, authorName: (await names([row.author_id])).get(row.author_id) ?? "" };
}

export async function createWanted(a: { communityId: string; title: string; description?: string }): Promise<string> {
  const { data, error } = await supabase.rpc("create_wanted", { p_community: a.communityId, p_title: a.title, p_description: a.description || null });
  if (error) fail(error.message);
  return z.string().uuid().parse(data);
}

export async function listResponses(postId: string): Promise<WantedResponse[]> {
  const { data, error } = await supabase.from("wanted_responses").select("*").eq("post_id", postId).order("created_at");
  if (error) fail(error.message);
  const rows = z.array(responseSchema).parse(data ?? []);
  const n = await names(rows.map((r) => r.responder_id));
  const listingIds = rows.map((r) => r.listing_id).filter((x): x is string => !!x);
  const titles = new Map<string, string>();
  if (listingIds.length) {
    const { data: ls } = await supabase.from("listings").select("id, title").in("id", listingIds);
    for (const l of ls ?? []) titles.set((l as any).id, (l as any).title);
  }
  return rows.map((r) => ({ ...r, responderName: n.get(r.responder_id) ?? "", listingTitle: r.listing_id ? (titles.get(r.listing_id) ?? null) : null }));
}

export async function respondWanted(a: { postId: string; message: string; listingId?: string | null }): Promise<void> {
  const { error } = await supabase.rpc("respond_wanted", { p_post: a.postId, p_message: a.message, p_listing: a.listingId ?? null });
  if (error) fail(error.message);
}

export async function setWantedStatus(postId: string, status: "resolved" | "cancelled"): Promise<void> {
  const { error } = await supabase.rpc("set_wanted_status", { p_post: postId, p_status: status });
  if (error) fail(error.message);
}
