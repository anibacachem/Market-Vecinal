"use client";

import { useActionState, useState } from "react";
import { resolveReport } from "./actions";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";
import { isDestructive, type ModerationAction } from "@/lib/moderation-rules";
import { t } from "@/lib/i18n";

export function ResolveForm({ reportId, actions }: { reportId: string; actions: ModerationAction[] }) {
  const [state, formAction, pending] = useActionState(resolveReport, null);
  const [action, setAction] = useState<ModerationAction>(actions[0] ?? "dismiss");
  const destructive = isDestructive(action);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="reportId" value={reportId} />
      {state ? <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert> : null}
      <fieldset>
        <legend className={labelClass}>{t("moderation.actionLabel")}</legend>
        <div className="mt-2 space-y-2">
          {actions.map((a) => (
            <label key={a} className="flex min-h-11 items-start gap-3 rounded-xl border border-borde p-3 has-[:checked]:border-primario has-[:checked]:bg-superficie">
              <input type="radio" name="action" value={a} checked={action === a} onChange={() => setAction(a)} className="mt-1 size-4" />
              <span>
                <span className="block text-sm font-semibold">{t(`moderation.${a}`)}</span>
                <span className="block text-sm text-texto-suave">{t(`moderation.${a}Help`)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="note" className={labelClass}>
          {t("common.note")}{destructive ? " *" : ""}
        </label>
        <textarea id="note" name="note" rows={3} maxLength={500} required={destructive} aria-describedby="note-help" className={inputClass} />
        <p id="note-help" className="mt-1 text-xs text-texto-suave">{destructive ? t("common.noteRequired") : t("moderation.noteHelp")}</p>
      </div>
      {destructive ? (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" name="confirmed" required className="size-4" />
          {t("moderation.confirmDestructive")}
        </label>
      ) : null}
      <Button type="submit" variant={destructive ? "danger" : "primary"} disabled={pending}>{pending ? t("common.loading") : t("moderation.submit")}</Button>
    </form>
  );
}
