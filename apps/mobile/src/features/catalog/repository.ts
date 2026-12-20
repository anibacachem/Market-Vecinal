import { parseBackendError, type ListingStatus, type ListingType } from "@nuva/domain";
import { categorySchema, listingRowSchema, type Category, type ListingRow } from "@nuva/validation";
import * as Crypto from "expo-crypto";
import { z } from "zod";
import { supabase } from "@/services/supabase";

export const MEDIA_BUCKET = "listing-media";
export const SIGNED_URL_SECONDS = 900;

export class CatalogError extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}

const KNOWN = ["invalid_categories", "photo_required", "food_declaration_required", "invalid_state", "out_of_stock", "forbidden", "not_found", "too_many_photos"];
function fail(message: string | undefined): never {
  const code = KNOWN.find((c) => message?.includes(c)) ?? parseBackendError(message) ?? "unknown";
  throw new CatalogError(code);
}

// ───────── categorías ─────────
export async function listCategories(locale = "es-CL"): Promise<Category[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("id, slug, kind, sort_order, category_translations!inner(name, locale)")
    .eq("category_translations.locale", locale)
    .order("sort_order");
  if (error) fail(error.message);
  const rows = (data ?? []).map((r: any) => ({ id: r.id, slug: r.slug, kind: r.kind, name: r.category_translations[0]?.name ?? r.slug }));
  return z.array(categorySchema).parse(rows);
}

// ───────── publicaciones ─────────
export type SearchCursor = { afterPublished?: string | null; afterPrice?: number | null; afterId?: string | null };
export type SearchParams = {
  communityId: string;
  query?: string;
  categoryId?: string | null;
  type?: ListingType | null;
  availableToday?: boolean;
  sort?: "recent" | "price_asc";
  limit?: number;
  cursor?: SearchCursor | null;
};
export type ListingWithMedia = ListingRow & { photos: string[]; authorName: string };

async function withMediaAndAuthors(rows: ListingRow[]): Promise<ListingWithMedia[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const authors = [...new Set(rows.map((r) => r.author_id))];
  const [media, profiles] = await Promise.all([
    supabase.from("listing_media").select("listing_id, path, position").in("listing_id", ids).order("position"),
    supabase.from("profiles").select("id, display_name").in("id", authors),
  ]);
  if (media.error) fail(media.error.message);
  const byListing = new Map<string, string[]>();
  for (const m of media.data ?? []) byListing.set(m.listing_id, [...(byListing.get(m.listing_id) ?? []), m.path]);
  const names = new Map((profiles.data ?? []).map((p: any) => [p.id, p.display_name as string]));
  return rows.map((r) => ({ ...r, photos: byListing.get(r.id) ?? [], authorName: names.get(r.author_id) || "" }));
}

export async function searchListings(p: SearchParams): Promise<{ items: ListingWithMedia[]; next: SearchCursor | null }> {
  const limit = p.limit ?? 20;
  const { data, error } = await supabase.rpc("search_listings", {
    p_community: p.communityId,
    p_query: p.query?.trim() ? p.query.trim() : null,
    p_category: p.categoryId ?? null,
    p_type: p.type ?? null,
    p_available_today: p.availableToday ?? false,
    p_sort: p.sort ?? "recent",
    p_limit: limit,
    p_after_published: p.cursor?.afterPublished ?? null,
    p_after_price: p.cursor?.afterPrice ?? null,
    p_after_id: p.cursor?.afterId ?? null,
  });
  if (error) fail(error.message);
  const rows = z.array(listingRowSchema).parse(data ?? []);
  const last = rows[rows.length - 1];
  const next: SearchCursor | null =
    rows.length === limit && last ? { afterPublished: last.published_at, afterPrice: last.price_amount, afterId: last.id } : null;
  return { items: await withMediaAndAuthors(rows), next };
}

export async function getListing(id: string): Promise<ListingWithMedia | null> {
  const { data, error } = await supabase.from("listings").select("*").eq("id", id).maybeSingle();
  if (error) fail(error.message);
  if (!data) return null;
  return (await withMediaAndAuthors([listingRowSchema.parse(data)]))[0] ?? null;
}

export async function listMyListings(userId: string, communityId: string): Promise<ListingWithMedia[]> {
  const { data, error } = await supabase
    .from("listings").select("*").eq("author_id", userId).eq("community_id", communityId)
    .neq("status", "archived").order("created_at", { ascending: false });
  if (error) fail(error.message);
  return withMediaAndAuthors(z.array(listingRowSchema).parse(data ?? []));
}

export async function listActiveByAuthor(authorId: string, communityId: string): Promise<ListingWithMedia[]> {
  const { data, error } = await supabase
    .from("listings").select("*").eq("author_id", authorId).eq("community_id", communityId).eq("status", "active")
    .order("published_at", { ascending: false }).limit(40);
  if (error) fail(error.message);
  return withMediaAndAuthors(z.array(listingRowSchema).parse(data ?? []));
}

export type ListingColumns = {
  type: ListingType; title: string; description: string | null; pricing: string; price_amount: number | null;
  condition: string | null; stock: number | null; tags: string[]; attributes: Record<string, unknown>;
};

export async function createDraft(args: { communityId: string; authorId: string; categoryId: string; extraCategoryIds?: string[] } & ListingColumns): Promise<string> {
  const { communityId, authorId, categoryId, extraCategoryIds = [], ...cols } = args;
  const { data, error } = await supabase
    .from("listings")
    .insert({ community_id: communityId, author_id: authorId, category_id: categoryId, extra_category_ids: extraCategoryIds, ...cols })
    .select("id").single();
  if (error) fail(error.message);
  return (data as { id: string }).id;
}

export async function updateListing(id: string, categoryId: string, cols: ListingColumns, extraCategoryIds: string[] = []): Promise<void> {
  const { error } = await supabase.from("listings").update({ category_id: categoryId, extra_category_ids: extraCategoryIds, ...cols }).eq("id", id);
  if (error) fail(error.message);
}

const rpc = async (fn: string, args: Record<string, unknown>) => {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) fail(error.message);
  return data;
};
export const publishListing = (id: string) => rpc("publish_listing", { p_listing: id });
export const setListingStatus = (id: string, status: ListingStatus) => rpc("set_listing_status", { p_listing: id, p_status: status });
export const renewListing = (id: string) => rpc("renew_listing", { p_listing: id });
export const setAvailableToday = (id: string, on: boolean) => rpc("set_available_today", { p_listing: id, p_on: on });

export async function deleteDraft(id: string): Promise<void> {
  const { error } = await supabase.from("listings").delete().eq("id", id);
  if (error) fail(error.message);
}

// ───────── favoritos ─────────
export async function listFavoriteIds(): Promise<string[]> {
  const { data, error } = await supabase.from("favorites").select("listing_id").order("created_at", { ascending: false });
  if (error) fail(error.message);
  return (data ?? []).map((r: any) => r.listing_id as string);
}

export async function listFavoriteListings(): Promise<ListingWithMedia[]> {
  const ids = await listFavoriteIds();
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("listings").select("*").in("id", ids);
  if (error) fail(error.message);
  const rows = z.array(listingRowSchema).parse(data ?? []);
  rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return withMediaAndAuthors(rows);
}

export async function addFavorite(userId: string, listingId: string, communityId: string): Promise<void> {
  const { error } = await supabase.from("favorites").insert({ user_id: userId, listing_id: listingId, community_id: communityId });
  if (error && !error.message.includes("duplicate")) fail(error.message);
}

export async function removeFavorite(userId: string, listingId: string): Promise<void> {
  const { error } = await supabase.from("favorites").delete().eq("user_id", userId).eq("listing_id", listingId);
  if (error) fail(error.message);
}

// ───────── fotos ─────────
export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
  if (error) fail(error.message);
  const out: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  return out;
}

/** Sube una foto ya procesada (JPEG sin metadatos) y registra su fila. Si falla el registro, borra el archivo. */
export async function uploadListingPhoto(args: { communityId: string; listingId: string; fileUri: string; position: number; width: number; height: number }): Promise<string> {
  const path = `${args.communityId}/${args.listingId}/${Crypto.randomUUID()}.jpg`;
  const buf = await (await fetch(args.fileUri)).arrayBuffer();
  const up = await supabase.storage.from(MEDIA_BUCKET).upload(path, buf, { contentType: "image/jpeg", upsert: false });
  if (up.error) fail(up.error.message);
  const { error } = await supabase.from("listing_media").insert({
    listing_id: args.listingId, community_id: args.communityId, path, position: args.position, width: args.width, height: args.height,
  });
  if (error) {
    await supabase.storage.from(MEDIA_BUCKET).remove([path]);
    fail(error.message);
  }
  return path;
}

export async function removeListingPhoto(path: string): Promise<void> {
  const { error } = await supabase.from("listing_media").delete().eq("path", path);
  if (error) fail(error.message);
  await supabase.storage.from(MEDIA_BUCKET).remove([path]);
}

// ───────── cuenta ─────────
export async function updateDisplayName(userId: string, displayName: string): Promise<void> {
  const { error } = await supabase.from("profiles").update({ display_name: displayName }).eq("id", userId);
  if (error) fail(error.message);
}

export async function getMyProfile(userId: string): Promise<{ display_name: string }> {
  const { data, error } = await supabase.from("profiles").select("display_name").eq("id", userId).single();
  if (error) fail(error.message);
  return data as { display_name: string };
}

export async function deleteMyAccount(): Promise<void> {
  const { error } = await supabase.rpc("delete_my_account");
  if (error) fail(error.message);
  await supabase.auth.signOut({ scope: "local" });
}
