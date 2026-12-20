import type { Metadata } from "next";
import Link from "next/link";
import { requireAccess } from "@/lib/session";
import { listCommunities } from "@/features/communities/queries";
import { Badge, EmptyState, PageTitle, Table } from "@/components/ui";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("communities.title") };

export default async function CommunitiesPage() {
  await requireAccess();
  const rows = await listCommunities();
  return (
    <>
      <PageTitle>{t("communities.title")}</PageTitle>
      {rows.length === 0 ? <EmptyState>{t("communities.empty")}</EmptyState> : (
        <Table caption={t("communities.title")} head={[t("communities.name"), t("communities.type"), t("communities.city"), t("common.status"), t("communities.members"), t("communities.pending")]}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-3"><Link className="font-semibold text-primario underline" href={`/communities/${c.id}`}>{c.name}</Link></td>
              <td className="px-4 py-3">{t(`communities.typeLabel.${c.type}`)}</td>
              <td className="px-4 py-3">{c.city ?? t("common.none")}</td>
              <td className="px-4 py-3"><Badge tone={c.status === "active" ? "success" : "neutral"}>{t(`communities.statusLabel.${c.status}`)}</Badge></td>
              <td className="px-4 py-3">{c.active}</td>
              <td className="px-4 py-3">{c.pending > 0 ? <Badge tone="warning">{c.pending}</Badge> : 0}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
