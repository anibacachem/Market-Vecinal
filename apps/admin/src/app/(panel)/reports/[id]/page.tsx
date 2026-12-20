import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/session";
import { getReport } from "@/features/reports/queries";
import { Evidence } from "@/features/reports/evidence";
import { StatusBadge } from "@/features/reports/badges";
import { ResolveForm } from "@/features/reports/resolve-form";
import { Alert, Card, LinkButton, PageTitle } from "@/components/ui";
import { availableActions } from "@/lib/moderation-rules";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("reports.title") };

export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAccess();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const report = await getReport(id);
  if (!report) notFound();

  const open = report.status === "open" || report.status === "reviewing";
  const actions = availableActions(report.target_type, report.target_user_id !== null);

  return (
    <>
      <div className="mb-4"><LinkButton href="/reports">{t("common.back")}</LinkButton></div>
      <PageTitle sub={`${report.communities?.name ?? ""} · ${formatDateTime(report.created_at)}`}>
        {t(`reports.targetType.${report.target_type}`)}: {t(`reports.reasonLabel.${report.reason}`)}
      </PageTitle>

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <Card>
            <h2 className="mb-3 text-lg font-semibold">{t("reports.evidence")}</h2>
            <p className="mb-4 text-xs text-texto-suave">{t("reports.evidenceHint")}</p>
            <Evidence targetType={report.target_type} snapshot={report.snapshot} />
          </Card>
          <Card>
            <dl className="grid gap-3 text-sm sm:grid-cols-[12rem_1fr]">
              <dt className="font-semibold">{t("common.status")}</dt><dd><StatusBadge status={report.status} /></dd>
              <dt className="font-semibold">{t("reports.reporter")}</dt><dd>{report.reporterName ?? t("reports.removedUser")}</dd>
              <dt className="font-semibold">{t("reports.targetUser")}</dt><dd>{report.targetName ?? t("common.unknown")}</dd>
              <dt className="font-semibold">{t("reports.details")}</dt><dd className="whitespace-pre-wrap break-words">{report.details || t("common.none")}</dd>
              {!open ? (
                <>
                  <dt className="font-semibold">{t("reports.resolvedAt")}</dt><dd>{formatDateTime(report.resolved_at)}{report.resolverName ? ` · ${report.resolverName}` : ""}</dd>
                  <dt className="font-semibold">{t("reports.resolutionNote")}</dt><dd className="whitespace-pre-wrap break-words">{report.resolution_note || t("common.none")}</dd>
                </>
              ) : null}
            </dl>
          </Card>
        </div>
        <Card>
          <h2 className="mb-4 text-lg font-semibold">{t("moderation.title")}</h2>
          {open ? <ResolveForm reportId={report.id} actions={actions} /> : <Alert tone="info">{t("moderation.alreadyResolved")}</Alert>}
        </Card>
      </div>
    </>
  );
}
