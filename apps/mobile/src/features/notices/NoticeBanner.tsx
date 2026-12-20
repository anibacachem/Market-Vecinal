import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Button, Text } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useAcknowledgeNotice, useNotices } from "./hooks";

/** Aviso de moderación al vecino (advertencia o publicación retirada). No indica quién reportó. */
export function NoticeBanner() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { data = [] } = useNotices();
  const ack = useAcknowledgeNotice();
  const notice = data[0];
  if (!notice) return null;
  return (
    <View accessibilityRole="alert" style={{ gap: spacing.sm, padding: spacing.lg, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.warning }}>
      <Text variant="headline">{t(`notices.${notice.kind}.title`)}</Text>
      {notice.listing_title ? <Text variant="subhead" secondary>{t("notices.about", { title: notice.listing_title })}</Text> : null}
      <Text variant="body">{t(`notices.${notice.kind}.body`)}</Text>
      {notice.note ? <Text variant="body">{t("notices.note", { note: notice.note })}</Text> : null}
      {data.length > 1 ? <Text variant="footnote" secondary>{t("notices.more", { count: data.length - 1 })}</Text> : null}
      <Button label={t("notices.ack")} variant="tinted" loading={ack.isPending} onPress={() => ack.mutate(notice.id)} />
    </View>
  );
}
