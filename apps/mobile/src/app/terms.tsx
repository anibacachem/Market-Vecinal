import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Card, Screen, Text } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";

export default function TermsScreen() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const sections = t("terms.sections", { returnObjects: true }) as { title: string; body: string }[];
  return (
    <Screen title={t("terms.title")}>
      <Text variant="footnote" secondary>{t("terms.draftNote")}</Text>
      <View style={{ gap: spacing.md }}>
        {sections.map((s) => (
          <Card key={s.title}>
            <Text variant="headline">{s.title}</Text>
            <Text secondary>{s.body}</Text>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
