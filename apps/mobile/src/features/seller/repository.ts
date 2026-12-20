import { z } from "zod";
import { supabase } from "@/services/supabase";

const reviewSchema = z.object({ score: z.number(), comment: z.string().nullable(), created_at: z.string() });
export type Review = z.infer<typeof reviewSchema>;

export async function getSellerName(id: string): Promise<string> {
  const { data, error } = await supabase.from("profiles").select("display_name").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.display_name as string | undefined) ?? "";
}

/** Reseñas recibidas (sin identificar a quien califica). */
export async function listReviews(id: string): Promise<Review[]> {
  const { data, error } = await supabase.from("ratings").select("score, comment, created_at").eq("ratee_id", id).order("created_at", { ascending: false }).limit(20);
  if (error) throw new Error(error.message);
  return z.array(reviewSchema).parse(data ?? []);
}
