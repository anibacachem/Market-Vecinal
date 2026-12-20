"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { resolveSchema } from "@/lib/schemas";
import { validateResolve } from "@/lib/moderation-rules";
import { translateServerError } from "@/lib/errors";
import { t } from "@/lib/i18n";
import type { ActionState } from "@/lib/action-state";

export async function resolveReport(_prev: ActionState, form: FormData): Promise<ActionState> {
  const parsed = resolveSchema.safeParse({
    reportId: form.get("reportId"), action: form.get("action"), note: form.get("note") ?? "", confirmed: form.get("confirmed") === "on",
  });
  if (!parsed.success) return { ok: false, message: t("errors.validation") };
  const { reportId, action, note, confirmed } = parsed.data;
  const problem = validateResolve({ action, note, confirmed });
  if (problem) return { ok: false, message: t(problem) };

  const supabase = await createClient();
  const { error } = await supabase.rpc("resolve_report", { p_report: reportId, p_action: action, p_note: note || null });
  if (error) return { ok: false, message: translateServerError(error) };
  revalidatePath("/reports");
  revalidatePath(`/reports/${reportId}`);
  revalidatePath("/");
  return { ok: true, message: t("moderation.success") };
}
