import { z } from "zod";
import { supabase } from "@/services/supabase";

const noticeSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(["warning", "listing_removed"]),
  listing_title: z.string().nullable(),
  note: z.string().nullable(),
  created_at: z.string(),
});
export type Notice = z.infer<typeof noticeSchema>;

export async function listUnreadNotices(): Promise<Notice[]> {
  const { data, error } = await supabase
    .from("user_notices")
    .select("id, kind, listing_title, note, created_at")
    .is("read_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return z.array(noticeSchema).parse(data);
}

export async function acknowledgeNotice(id: string): Promise<void> {
  const { error } = await supabase.rpc("acknowledge_notice", { p_notice: id });
  if (error) throw new Error(error.message);
}
