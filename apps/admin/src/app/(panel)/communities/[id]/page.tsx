import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/session";
import { getCommunity } from "@/features/communities/queries";
import { DecideButtons, RevokeForm, RoleForm } from "@/features/communities/member-actions";
import { InvitesPanel } from "@/features/communities/invites-panel";
import { Badge, Card, EmptyState, LinkButton, PageTitle, Table } from "@/components/ui";
import { canRevokeMember, type CommunityRole } from "@/lib/roles";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("communities.title") };

export default async function CommunityPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAccess();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const data = await getCommunity(id);
  if (!data) notFound();
  const { community, members, invites } = data;

  const myRole = (members.find((m) => m.user_id === session.userId && m.status === "active")?.role ?? null) as CommunityRole | null;
  const pending = members.filter((m) => m.status === "pending");
  const others = members.filter((m) => m.status !== "pending");
  const displayName = (n: string | null) => n ?? t("members.noName");

  return (
    <>
      <div className="mb-4"><LinkButton href="/communities">{t("common.back")}</LinkButton></div>
      <PageTitle sub={`${t(`communities.typeLabel.${community.type}`)} · ${community.city ?? ""}`}>{community.name}</PageTitle>

      <div className="space-y-6">
        <Card>
          <dl className="grid gap-3 text-sm sm:grid-cols-[12rem_1fr]">
            <dt className="font-semibold">{t("common.status")}</dt><dd><Badge tone={community.status === "active" ? "success" : "neutral"}>{t(`communities.statusLabel.${community.status}`)}</Badge></dd>
            <dt className="font-semibold">{t("communities.plan")}</dt><dd>{community.plan}</dd>
            <dt className="font-semibold">{t("communities.units")}</dt><dd>{community.unit_count ?? t("common.none")}</dd>
            <dt className="font-semibold">{t("communities.requiresApproval")}</dt><dd>{community.requires_approval ? t("communities.yes") : t("communities.no")}</dd>
            <dt className="font-semibold">{t("communities.description")}</dt><dd>{community.description || t("common.none")}</dd>
          </dl>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-semibold">{t("members.pendingTitle")}</h2>
          {pending.length === 0 ? <p className="text-sm text-texto-suave">{t("members.emptyPending")}</p> : (
            <Table caption={t("members.pendingTitle")} head={[t("members.name"), t("members.requestedAt"), t("common.actions")]}>
              {pending.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">{displayName(m.name)}</td>
                  <td className="px-4 py-3">{formatDateTime(m.requested_at)}</td>
                  <td className="px-4 py-3"><DecideButtons membershipId={m.id} communityId={id} name={displayName(m.name)} /></td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-semibold">{t("members.title")}</h2>
          {others.length === 0 ? <EmptyEmpty /> : (
            <Table caption={t("members.title")} head={[t("members.name"), t("members.role"), t("common.status"), t("common.actions")]}>
              {others.map((m) => {
                const active = m.status === "active";
                const canRevoke = active && canRevokeMember({ isPlatformAdmin: session.access.isPlatformAdmin, actorRole: myRole, targetRole: m.role, isSelf: m.user_id === session.userId });
                return (
                  <tr key={m.id}>
                    <td className="px-4 py-3">{displayName(m.name)}</td>
                    <td className="px-4 py-3">
                      {active && session.access.isPlatformAdmin
                        ? <RoleForm membershipId={m.id} communityId={id} role={m.role} name={displayName(m.name)} />
                        : t(`roles.${m.role}`)}
                    </td>
                    <td className="px-4 py-3"><Badge tone={active ? "success" : "neutral"}>{t(`members.statusLabel.${m.status}`)}</Badge></td>
                    <td className="px-4 py-3">{canRevoke ? <RevokeForm membershipId={m.id} communityId={id} name={displayName(m.name)} /> : null}</td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>

        <InvitesPanel communityId={id} invites={invites} />
      </div>
    </>
  );
}

function EmptyEmpty() {
  return <EmptyState>{t("members.emptyMembers")}</EmptyState>;
}
