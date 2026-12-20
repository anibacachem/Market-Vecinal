import type { Metadata } from "next";
import Link from "next/link";
import { requireAccess } from "@/lib/session";
import { listCommunityOptions, listReports } from "@/features/reports/queries";
import { StatusBadge } from "@/features/reports/badges";
import { Alert, Button, EmptyState, LinkButton, PageTitle, Table, inputClass, labelClass } from "@/components/ui";
import { PAGE_SIZE, parseReportFilters, toQueryString } from "@/lib/report-filters";
import { formatAge, formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("reports.title") };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAccess();
  const filters = parseReportFilters(await searchParams);
  const [{ rows, total, error }, communities] = await Promise.all([listReports(filters), listCommunityOptions()]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageTitle>{t("reports.title")}</PageTitle>
      <form method="get" className="mb-6 grid gap-4 rounded-2xl border border-borde bg-white p-4 sm:grid-cols-4" aria-label={t("common.filter")}>
        <div>
          <label htmlFor="status" className={labelClass}>{t("reports.filterStatus")}</label>
          <select id="status" name="status" defaultValue={filters.status} className={inputClass}>
            {(["open", "resolved", "dismissed", "all"] as const).map((s) => <option key={s} value={s}>{t(`reports.statusFilter.${s}`)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="target" className={labelClass}>{t("reports.filterTarget")}</label>
          <select id="target" name="target" defaultValue={filters.target ?? ""} className={inputClass}>
            <option value="">{t("common.all")}</option>
            {(["listing", "user", "message"] as const).map((s) => <option key={s} value={s}>{t(`reports.targetType.${s}`)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="community" className={labelClass}>{t("reports.filterCommunity")}</label>
          <select id="community" name="community" defaultValue={filters.community ?? ""} className={inputClass}>
            <option value="">{t("common.all")}</option>
            {communities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <Button type="submit">{t("common.filter")}</Button>
          <LinkButton href="/reports">{t("common.clear")}</LinkButton>
        </div>
      </form>

      {error ? <Alert tone="error">{t("errors.unknown")}</Alert> : null}
      {rows.length === 0 && !error ? (
        <EmptyState>{t("reports.empty")}</EmptyState>
      ) : (
        <Table caption={t("reports.title")} head={[t("reports.age"), t("reports.target"), t("reports.reason"), t("common.community"), t("common.status"), t("common.actions")]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-3"><span title={formatDateTime(r.created_at)}>{formatAge(r.created_at)}</span></td>
              <td className="px-4 py-3">{t(`reports.targetType.${r.target_type}`)}</td>
              <td className="px-4 py-3">{t(`reports.reasonLabel.${r.reason}`)}</td>
              <td className="px-4 py-3">{r.communities?.name ?? t("common.none")}</td>
              <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
              <td className="px-4 py-3"><Link className="font-semibold text-primario underline" href={`/reports/${r.id}`}>{t("common.details")}</Link></td>
            </tr>
          ))}
        </Table>
      )}

      {pages > 1 ? (
        <nav aria-label="Paginación" className="mt-4 flex items-center gap-3 text-sm">
          {filters.page > 1 ? <LinkButton href={`/reports${toQueryString({ ...filters, page: filters.page - 1 })}`}>{t("common.previous")}</LinkButton> : null}
          <span>{t("common.page", { page: filters.page })} / {pages}</span>
          {filters.page < pages ? <LinkButton href={`/reports${toQueryString({ ...filters, page: filters.page + 1 })}`}>{t("common.next")}</LinkButton> : null}
        </nav>
      ) : null}
    </>
  );
}
