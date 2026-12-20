import type { SupabaseClient } from "@supabase/supabase-js";

/** Nombres visibles (solo display_name; nunca email/teléfono). Lo que RLS no deje ver, no aparece. */
export async function fetchNames(supabase: SupabaseClient, ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  const map = new Map<string, string>();
  if (unique.length === 0) return map;
  const { data } = await supabase.from("profiles").select("id, display_name").in("id", unique);
  for (const p of data ?? []) if (p.display_name) map.set(p.id as string, p.display_name as string);
  return map;
}
