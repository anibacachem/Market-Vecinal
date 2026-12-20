"use client";

import { useActionState, useState } from "react";
import { createInvite, revokeInvite } from "./actions";
import { Alert, Badge, Button, Card, inputClass, labelClass, Table } from "@/components/ui";
import { inviteState } from "@/lib/invites";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { InviteListRow } from "./queries";

function RevokeInviteButton({ inviteId, communityId }: { inviteId: string; communityId: string }) {
  const [state, action, pending] = useActionState(revokeInvite, null);
  return (
    <form action={action}>
      <input type="hidden" name="inviteId" value={inviteId} />
      <input type="hidden" name="communityId" value={communityId} />
      <Button type="submit" variant="secondary" disabled={pending}>{t("invites.revoke")}</Button>
      {state && !state.ok ? <Alert tone="error">{state.message}</Alert> : null}
    </form>
  );
}

export function InvitesPanel({ communityId, invites }: { communityId: string; invites: InviteListRow[] }) {
  const [state, action, pending] = useActionState(createInvite, null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const code = state?.ok ? state.data?.code : undefined;
  const showCode = code && dismissed !== code;

  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">{t("invites.title")}</h2>
      <p className="mb-4 text-xs text-texto-suave">{t("invites.hashNote")}</p>

      {showCode ? (
        <div className="mb-4 space-y-2">
          <Alert tone="info">
            <p className="font-semibold">{t("invites.codeTitle")}</p>
            <p className="my-2 select-all font-mono text-2xl tracking-widest" aria-label="Código de invitación">{code}</p>
            <p>{t("invites.codeWarning")}</p>
            {state?.data?.expires_at ? <p>{t("invites.codeExpires", { date: formatDateTime(state.data.expires_at) })}</p> : null}
          </Alert>
          <Button variant="secondary" onClick={() => setDismissed(code)}>{t("invites.codeAck")}</Button>
        </div>
      ) : null}
      {state && !state.ok ? <div className="mb-4"><Alert tone="error">{state.message}</Alert></div> : null}

      <form action={action} className="mb-6 grid gap-4 sm:grid-cols-4">
        <input type="hidden" name="communityId" value={communityId} />
        <div><label htmlFor="label" className={labelClass}>{t("invites.label")}</label><input id="label" name="label" maxLength={60} className={inputClass} /></div>
        <div><label htmlFor="ttlHours" className={labelClass}>{t("invites.ttlHours")}</label><input id="ttlHours" name="ttlHours" type="number" min={1} max={2160} defaultValue={168} required className={inputClass} /></div>
        <div><label htmlFor="maxUses" className={labelClass}>{t("invites.maxUses")}</label><input id="maxUses" name="maxUses" type="number" min={1} max={1000} defaultValue={50} required className={inputClass} /></div>
        <div className="flex items-end"><Button type="submit" disabled={pending}>{t("invites.create")}</Button></div>
      </form>

      {invites.length === 0 ? <p className="text-sm text-texto-suave">{t("invites.empty")}</p> : (
        <Table caption={t("invites.title")} head={[t("invites.label"), t("common.status"), t("invites.uses"), t("invites.expires"), t("common.actions")]}>
          {invites.map((i) => {
            const s = inviteState(i);
            return (
              <tr key={i.id}>
                <td className="px-4 py-3">{i.label || t("common.none")}</td>
                <td className="px-4 py-3"><Badge tone={s === "active" ? "success" : "neutral"}>{t(`invites.${s === "revoked" ? "revoked" : s}`)}</Badge></td>
                <td className="px-4 py-3">{i.uses} / {i.max_uses}</td>
                <td className="px-4 py-3">{formatDateTime(i.expires_at)}</td>
                <td className="px-4 py-3">{s === "active" ? <RevokeInviteButton inviteId={i.id} communityId={communityId} /> : null}</td>
              </tr>
            );
          })}
        </Table>
      )}
    </Card>
  );
}
