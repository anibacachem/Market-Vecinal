import { REPORT_REASONS, type ReportReason } from "@nuva/domain";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { Button, Row, Screen, Section, Text, TextField, haptic } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import * as repo from "@/features/chat/repository";
import { ChatError } from "@/features/chat/repository";

export default function ReportScreen() {
  const p = useLocalSearchParams<{ type: "listing" | "user" | "message"; targetId: string; communityId?: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!reason) return;
    setBusy(true);
    try {
      if (p.type === "listing") await repo.reportListing(p.targetId, reason, details.trim() || undefined);
      else if (p.type === "message") await repo.reportMessage(Number(p.targetId), reason, details.trim() || undefined);
      else await repo.reportUser(p.targetId, p.communityId ?? "", reason, details.trim() || undefined);
      haptic("success");
      Alert.alert(t("report.thanks"));
      router.back();
    } catch (e) {
      const code = e instanceof ChatError ? e.code : "default";
      Alert.alert(t(`report.errors.${code}`, { defaultValue: t("report.errors.default") }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={t("report.title")}>
      <Text secondary>{t("report.subtitle")}</Text>
      <Section title={t("report.reason")}>
        {REPORT_REASONS.map((r, i) => (
          <Row
            key={r}
            label={t(`report.reasons.${r}`)}
            last={i === REPORT_REASONS.length - 1}
            onPress={() => setReason(r)}
            right={reason === r ? <Text style={{ color: colors.primary, fontWeight: "700" }}>✓</Text> : undefined}
          />
        ))}
      </Section>
      <TextField label={t("report.details")} value={details} onChangeText={setDetails} multiline maxLength={1000} style={{ minHeight: 96, textAlignVertical: "top" }} />
      <Button label={t("report.submit")} onPress={() => void submit()} disabled={!reason} loading={busy} />
      <Button label={t("common.cancel")} variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
