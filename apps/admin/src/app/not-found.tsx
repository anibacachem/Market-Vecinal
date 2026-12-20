import { LinkButton, Card } from "@/components/ui";
import { t } from "@/lib/i18n";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md p-8">
      <Card>
        <p className="mb-4 text-sm">{t("state.notFound")}</p>
        <LinkButton href="/">{t("common.back")}</LinkButton>
      </Card>
    </main>
  );
}
