import { parseSnapshot } from "@/lib/snapshot";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/i18n";

export function Evidence({ targetType, snapshot }: { targetType: "listing" | "user" | "message"; snapshot: unknown }) {
  const view = parseSnapshot(targetType, snapshot);
  if (view.kind === "empty") return <p className="text-sm text-texto-suave">{t("reports.noEvidence")}</p>;

  if (view.kind === "listing") {
    return (
      <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
        <dt className="font-semibold">{t("reports.listingTitle")}</dt><dd>{view.title || t("common.none")}</dd>
        <dt className="font-semibold">{t("reports.listingType")}</dt><dd>{view.type || t("common.none")}</dd>
        <dt className="font-semibold">{t("reports.listingDescription")}</dt><dd className="whitespace-pre-wrap break-words">{view.description || t("common.none")}</dd>
      </dl>
    );
  }
  if (view.kind === "user") {
    return <p className="text-sm"><span className="font-semibold">{t("reports.targetUser")}:</span> {view.displayName || t("common.unknown")}</p>;
  }
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{t("reports.context")}</h3>
      <ol className="space-y-2">
        {view.messages.map((m, i) => (
          <li key={`${m.id ?? i}`} className="rounded-xl bg-superficie p-3 text-sm">
            <p className="text-xs text-texto-suave">{formatDateTime(m.at)}{m.kind === "system" ? " · sistema" : ""}</p>
            <p className="whitespace-pre-wrap break-words">{m.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
