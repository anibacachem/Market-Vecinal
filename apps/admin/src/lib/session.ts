import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { deriveAccess, type Access, type MembershipRow } from "@/lib/roles";

export type Session = { userId: string; email: string | null; access: Access; displayName: string };

/** Usuario + rol, una vez por petición. Redirige a /login si no hay sesión. */
export const getSession = cache(async (): Promise<Session> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const [{ data: isAdmin }, { data: memberships }, { data: profile }] = await Promise.all([
    supabase.rpc("is_platform_admin"),
    supabase.from("memberships").select("community_id, role, status").eq("user_id", auth.user.id),
    supabase.from("profiles").select("display_name").eq("id", auth.user.id).maybeSingle(),
  ]);

  return {
    userId: auth.user.id,
    email: auth.user.email ?? null,
    access: deriveAccess(isAdmin === true, (memberships ?? []) as MembershipRow[]),
    displayName: profile?.display_name || "",
  };
});

/** Para páginas internas: exige tener algún rol; si no, va a /sin-acceso. */
export async function requireAccess(): Promise<Session> {
  const s = await getSession();
  if (!s.access.hasAccess) redirect("/sin-acceso");
  return s;
}
