import { Badge } from "@/components/ui";
import { t } from "@/lib/i18n";

export function StatusBadge({ status }: { status: string }) {
  const tone = status === "open" ? "warning" : status === "reviewing" ? "info" : status === "actioned" ? "success" : "neutral";
  return <Badge tone={tone}>{t(`reports.status.${status}`)}</Badge>;
}
