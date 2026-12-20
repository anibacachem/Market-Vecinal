import type { Metadata } from "next";
import Link from "next/link";
import { requireAccess } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { Alert, Card, PageTitle } from "@/components/ui";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("summary.title") };

export default async function SummaryPage() {
  const session = await requireAccess();
  const supabase = await createClient();
  const [reports, pending, communities] = await Promise.all([
    supabase.from("reports").select("id", { count: "exact", head: true }).in("status", ["open", "reviewing"]),
    supabase.from("memberships").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("communities").select("id", { count: "exact", head: true }),
  ]);

  const cards = [
    { label: t("summary.openReports"), value: reports.count ?? 0, href: "/reports" },
    { label: t("summary.pendingMemberships"), value: pending.count ?? 0, href: "/communities" },
    { label: t("summary.communities"), value: communities.count ?? 0, href: "/communities" },
  ];

  return (
    <>
      <PageTitle sub={session.access.isPlatformAdmin ? t("summary.scopePlatform") : t("summary.scopeLeader")}>{t("summary.title")}</PageTitle>
      <ul className="mb-6 grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <li key={c.label}>
            <Card>
              <p className="text-sm text-texto-suave">{c.label}</p>
              <p className="my-2 text-4xl font-bold text-primario-oscuro">{c.value}</p>
              <Link href={c.href} className="text-sm font-semibold text-primario underline">{t("summary.viewAll")}</Link>
            </Card>
          </li>
        ))}
      </ul>
      {session.access.isPlatformAdmin ? <Alert tone="info">{t("summary.platformReportsNote")}</Alert> : null}
    </>
  );
}
