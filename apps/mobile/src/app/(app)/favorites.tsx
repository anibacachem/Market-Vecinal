import { useTranslation } from "react-i18next";
import { EmptyState, Screen } from "@/design-system/components";

export default function Screen_favorites() {
  const { t } = useTranslation();
  return (
    <Screen>
      <EmptyState title={t("placeholders.soon")} body={t("placeholders.favorites")} />
    </Screen>
  );
}
