import type { Metadata } from "next";
import { requireAccess } from "@/lib/session";
import { listModerationActions } from "@/features/audit/queries";
import { Alert, EmptyState, LinkButton, PageTitle, Table } from "@/components/ui";
import { PAGE_SIZE } from "@/lib/report-filters";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("audit.title") };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAccess();
  const raw = Number((await searchParams).page);
  const page = Number.isInteger(raw) && raw >= 1 && raw <= 10000 ? raw : 1;
  const { rows, total, error } = await listModerationActions(page);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageTitle sub={t("audit.intro")}>{t("audit.title")}</PageTitle>
      <div className="mb-4"><Alert tone="info">{t("audit.limitation")}</Alert></div>
      {error ? <Alert tone="error">{t("errors.unknown")}</Alert> : null}
      {rows.length === 0 && !error ? <EmptyState>{t("audit.empty")}</EmptyState> : (
        <Table caption={t("audit.title")} head={[t("common.date"), t("audit.action"), t("common.community"), t("audit.actor"), t("audit.note")]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-3">{formatDateTime(r.created_at)}</td>
              <td className="px-4 py-3">{t(`moderation.${r.action}`)}</td>
              <td className="px-4 py-3">{r.communities?.name ?? t("common.none")}</td>
              <td className="px-4 py-3">{r.actorName ?? t("common.unknown")}</td>
              <td className="px-4 py-3 break-words">{r.note || t("common.none")}</td>
            </tr>
          ))}
        </Table>
      )}
      {pages > 1 ? (
        <nav aria-label="Paginación" className="mt-4 flex items-center gap-3 text-sm">
          {page > 1 ? <LinkButton href={`/audit?page=${page - 1}`}>{t("common.previous")}</LinkButton> : null}
          <span>{t("common.page", { page })} / {pages}</span>
          {page < pages ? <LinkButton href={`/audit?page=${page + 1}`}>{t("common.next")}</LinkButton> : null}
        </nav>
      ) : null}
    </>
  );
}
