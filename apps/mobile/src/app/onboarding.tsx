import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Button, PressableScale, Screen, Text } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useTerms } from "@/stores/terms";

const ICONS = ["people", "basket", "lock-closed"] as const;

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const accept = useTerms((s) => s.accept);
  const [ok, setOk] = useState(false);
  const points = t("onboarding.points", { returnObjects: true }) as { title: string; body: string }[];
  return (
    <Screen>
      <View style={{ gap: spacing.xs, marginTop: spacing.xl }}>
        <Text variant="largeTitle" accessibilityRole="header">{t("onboarding.title")}</Text>
        <Text secondary>{t("onboarding.subtitle")}</Text>
      </View>
      <View style={{ gap: spacing.lg, marginVertical: spacing.lg }}>
        {points.map((p, i) => (
          <View key={p.title} style={{ flexDirection: "row", gap: spacing.md, alignItems: "flex-start" }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name={ICONS[i] ?? "star"} size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="headline">{p.title}</Text>
              <Text secondary>{p.body}</Text>
            </View>
          </View>
        ))}
      </View>
      <PressableScale accessibilityRole="checkbox" accessibilityState={{ checked: ok }} haptic="light" onPress={() => setOk(!ok)} scaleTo={0.98} style={{ flexDirection: "row", gap: spacing.md, alignItems: "center", minHeight: 44 }}>
        <Ionicons name={ok ? "checkmark-circle" : "ellipse-outline"} size={28} color={ok ? colors.primary : colors.textSecondary} />
        <Text style={{ flex: 1 }}>{t("onboarding.accept")}</Text>
      </PressableScale>
      <Button label={t("onboarding.terms")} variant="ghost" onPress={() => router.push("/terms")} />
      <Button label={t("onboarding.start")} disabled={!ok} haptic="success" onPress={() => void accept()} />
    </Screen>
  );
}
