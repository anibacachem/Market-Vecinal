"use client";

import { useActionState } from "react";
import { decideMembership, revokeMembership, setMembershipRole } from "./actions";
import { Alert, Button, inputClass } from "@/components/ui";
import { t } from "@/lib/i18n";
import type { CommunityRole } from "@/lib/roles";

type Ids = { membershipId: string; communityId: string };

export function DecideButtons({ membershipId, communityId, name }: Ids & { name: string }) {
  const [state, action, pending] = useActionState(decideMembership, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="membershipId" value={membershipId} />
      <input type="hidden" name="communityId" value={communityId} />
      <Button type="submit" name="approve" value="true" disabled={pending} aria-label={`${t("members.approve")}: ${name}`}>{t("members.approve")}</Button>
      <Button type="submit" name="approve" value="false" variant="secondary" disabled={pending} aria-label={`${t("members.reject")}: ${name}`}>{t("members.reject")}</Button>
      {state && !state.ok ? <Alert tone="error">{state.message}</Alert> : null}
    </form>
  );
}

export function RevokeForm({ membershipId, communityId, name }: Ids & { name: string }) {
  const [state, action, pending] = useActionState(revokeMembership, null);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-semibold text-peligro">{t("members.revoke")}</summary>
      <form action={action} className="mt-2 space-y-2">
        <input type="hidden" name="membershipId" value={membershipId} />
        <input type="hidden" name="communityId" value={communityId} />
        <p>{t("members.confirmRevoke")}</p>
        <label className="block">
          <span className="sr-only">{`${t("members.reasonLabel")} ${name}`}</span>
          <input name="reason" maxLength={200} placeholder={t("members.reasonLabel")} className={inputClass} />
        </label>
        <Button type="submit" variant="danger" disabled={pending}>{t("members.revoke")}</Button>
        {state && !state.ok ? <Alert tone="error">{state.message}</Alert> : null}
      </form>
    </details>
  );
}

export function RoleForm({ membershipId, communityId, role, name }: Ids & { role: CommunityRole; name: string }) {
  const [state, action, pending] = useActionState(setMembershipRole, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="membershipId" value={membershipId} />
      <input type="hidden" name="communityId" value={communityId} />
      <label>
        <span className="sr-only">{`${t("members.roleLabel")}: ${name}`}</span>
        <select name="role" defaultValue={role} className="min-h-11 rounded-xl border border-borde bg-white px-2 text-sm">
          {(["member", "leader", "admin"] as const).map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
        </select>
      </label>
      <Button type="submit" variant="secondary" disabled={pending}>{t("members.apply")}</Button>
      {state ? <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert> : null}
    </form>
  );
}
