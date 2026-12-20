import { t } from "@/lib/i18n";

export default function Loading() {
  return <p role="status" className="text-sm text-texto-suave">{t("common.loading")}</p>;
}
