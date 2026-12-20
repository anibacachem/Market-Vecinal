"use server";

import { revalidatePath } from "next/cache";
import type { ZodType } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createInviteSchema, decideSchema, revokeInviteSchema, revokeMemberSchema, roleSchema } from "@/lib/schemas";
import { translateServerError } from "@/lib/errors";
import { t } from "@/lib/i18n";
import type { ActionState } from "@/lib/action-state";

function fields(form: FormData): Record<string, FormDataEntryValue> {
  return Object.fromEntries(form.entries());
}

async function run<T extends { communityId: string }>(
  form: FormData, schema: ZodType<T>, call: (input: T, db: SupabaseClient) => PromiseLike<{ error: { message?: string; code?: string } | null }>,
  successMessage: string,
): Promise<ActionState> {
  const parsed = schema.safeParse(fields(form));
  if (!parsed.success) return { ok: false, message: t("errors.validation") };
  const supabase = await createClient();
  const { error } = await call(parsed.data, supabase);
  if (error) return { ok: false, message: translateServerError(error) };
  revalidatePath(`/communities/${parsed.data.communityId}`);
  revalidatePath("/communities");
  revalidatePath("/");
  return { ok: true, message: successMessage };
}

export async function decideMembership(_p: ActionState, form: FormData) {
  return run(form, decideSchema, (i, db) => db.rpc("decide_membership", { p_membership: i.membershipId, p_approve: i.approve === "true" }), t("members.success"));
}

export async function revokeMembership(_p: ActionState, form: FormData) {
  return run(form, revokeMemberSchema, (i, db) => db.rpc("revoke_membership", { p_membership: i.membershipId, p_reason: i.reason || null }), t("members.success"));
}

export async function setMembershipRole(_p: ActionState, form: FormData) {
  return run(form, roleSchema, (i, db) => db.rpc("set_membership_role", { p_membership: i.membershipId, p_role: i.role }), t("members.success"));
}

export async function revokeInvite(_p: ActionState, form: FormData) {
  return run(form, revokeInviteSchema, (i, db) => db.rpc("revoke_invite", { p_invite: i.inviteId }), t("invites.success"));
}

/** Crea la invitación. El código en claro se devuelve UNA vez en `data.code`; la BD solo guarda su hash. */
export async function createInvite(_p: ActionState, form: FormData): Promise<ActionState> {
  const parsed = createInviteSchema.safeParse(fields(form));
  if (!parsed.success) return { ok: false, message: t("errors.validation") };
  const i = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_invite", {
    p_community: i.communityId, p_ttl_hours: i.ttlHours, p_max_uses: i.maxUses, p_label: i.label || null,
  });
  if (error) return { ok: false, message: translateServerError(error) };
  revalidatePath(`/communities/${i.communityId}`);
  const out = data as { code?: string; expires_at?: string } | null;
  if (!out?.code) return { ok: false, message: t("errors.unknown") };
  return { ok: true, message: t("invites.codeTitle"), data: { code: out.code, expires_at: out.expires_at ?? "" } };
}
