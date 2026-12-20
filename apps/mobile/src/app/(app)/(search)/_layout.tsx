import { useTranslation } from "react-i18next";
import { TabStack } from "@/components/TabStack";

export default function Layout() {
  const { t } = useTranslation();
  // iOS: cabecera con el buscador nativo. Android: buscador dentro del contenido.
  return <TabStack title={t("tabs.search")} iosHeader />;
}
