import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, View } from "react-native";
import { Button, PressableScale, Screen, Text, TextField, haptic } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useRateOrder } from "@/features/chat/hooks";
import { ChatError } from "@/features/chat/repository";

export default function RateScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const rate = useRateOrder();
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const submit = () =>
    rate.mutate({ id: orderId, score, comment: comment.trim() || undefined }, {
      onSuccess: () => { haptic("success"); Alert.alert(t("rating.thanks")); router.back(); },
      onError: (e) => {
        const code = e instanceof ChatError ? e.code : "default";
        Alert.alert(t(`rating.errors.${code}`, { defaultValue: t("rating.errors.default") }));
      },
    });
  return (
    <Screen title={t("rating.title")}>
      <Text secondary style={{ textAlign: "center" }}>{t("rating.prompt")}</Text>
      <View accessibilityRole="adjustable" accessibilityLabel={t("rating.score")} accessibilityValue={{ min: 1, max: 5, now: score }} style={{ flexDirection: "row", gap: spacing.sm, justifyContent: "center" }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <PressableScale key={n} accessibilityRole="button" accessibilityLabel={`${n}`} haptic="light" scaleTo={0.8} onPress={() => setScore(n)} style={{ padding: spacing.xs }}>
            <Ionicons name={n <= score ? "star" : "star-outline"} size={48} color={n <= score ? colors.primary : colors.textSecondary} />
          </PressableScale>
        ))}
      </View>
      <Text variant="title2" style={{ textAlign: "center", minHeight: 30, color: colors.primary }} accessibilityLiveRegion="polite">
        {score > 0 ? t(`rating.labels.${score}`) : " "}
      </Text>
      <TextField label={t("rating.comment")} value={comment} onChangeText={setComment} multiline maxLength={500} style={{ minHeight: 96, textAlignVertical: "top" }} />
      <Button label={t("rating.submit")} onPress={submit} disabled={score === 0} loading={rate.isPending} />
      <Button label={t("common.cancel")} variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
