import { router, Stack } from "expo-router";
import { headerBlur } from "@/design-system/headerBlur";
import { useEffect, useMemo, useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Platform } from "react-native";
import { Button, EmptyState, Row, Screen, Section, SwitchRow, Text } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useMarkRead, useNotifications, usePrefs, useSavePrefs } from "@/features/notifications/hooks";
import { enablePush, getPushState, routeForNotification, type PushState } from "@/features/notifications/push";
import { DEFAULT_PREFS, type AppNotification } from "@/features/notifications/repository";

function describe(n: AppNotification, t: TFunction): string {
  const d = n.data as Record<string, string | undefined>;
  switch (n.kind) {
    case "message": return t("notifications.text.message", { name: d.sender_name || t("catalog.neighbor") });
    case "order": return t(`notifications.text.order.${d.status ?? "other"}`, { title: d.listing_title ?? "", defaultValue: t("notifications.text.order.other", { title: d.listing_title ?? "" }) });
    case "wanted_response": return t("notifications.text.wanted", { name: d.responder_name || t("catalog.neighbor"), title: d.post_title ?? "" });
    case "favorite_available": return t("notifications.text.favorite", { title: d.listing_title ?? "" });
  }
}

function ago(iso: string): string {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("es-CL", { day: "numeric", month: "short" });
}

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { data = [], isLoading, isError, refetch } = useNotifications();
  const markRead = useMarkRead();
  const { data: prefs = DEFAULT_PREFS } = usePrefs();
  const save = useSavePrefs();
  const [push, setPush] = useState<PushState>("undetermined");
  useEffect(() => { void getPushState().then(setPush); }, []);
  const headerOptions = useMemo(() => ({ headerShown: true, title: t("notifications.title"), headerBackButtonDisplayMode: "minimal" as const, headerTransparent: Platform.OS === "ios", ...headerBlur, headerShadowVisible: false, headerLargeTitle: Platform.OS === "ios", headerLargeTitleShadowVisible: false, headerLargeStyle: { backgroundColor: "transparent" } }), [t]);

  const open = (n: AppNotification) => {
    if (!n.read_at) markRead.mutate(n.id);
    const target = routeForNotification(n.kind, n.data);
    if (target) router.push(target as never);
  };
  const toggle = (key: keyof typeof prefs) => (v: boolean) => save.mutate({ ...prefs, [key]: v });

  return (
    <Screen>
      <Stack.Screen options={headerOptions} />
      {push !== "granted" ? (
        <Section title={t("notifications.pushTitle")}>
          <Text variant="body" style={{ padding: spacing.md }}>
            {push === "denied" ? t("notifications.pushDenied") : push === "unsupported" ? t("notifications.pushUnsupported") : t("notifications.pushBody")}
          </Text>
          {push === "undetermined" ? <Button label={t("notifications.pushEnable")} onPress={() => void enablePush().then(setPush)} /> : null}
        </Section>
      ) : null}

      <Section title={t("notifications.prefs")}>
        <SwitchRow label={t("notifications.prefMessages")} value={prefs.messages} onValueChange={toggle("messages")} />
        <SwitchRow label={t("notifications.prefOrders")} value={prefs.orders} onValueChange={toggle("orders")} />
        <SwitchRow label={t("notifications.prefWanted")} value={prefs.wanted} onValueChange={toggle("wanted")} />
        <SwitchRow label={t("notifications.prefFavorites")} value={prefs.favorites} onValueChange={toggle("favorites")} />
      </Section>

      <Section title={t("notifications.recent")}>
        {isLoading ? <ActivityIndicator /> : null}
        {isError ? <Row label={t("common.retry")} onPress={() => void refetch()} /> : null}
        {!isLoading && !isError && data.length === 0 ? <EmptyState title={t("notifications.empty")} body={t("notifications.emptyBody")} /> : null}
        {data.map((n, i) => (
          <Row key={n.id} label={describe(n, t)} detail={ago(n.created_at)} last={i === data.length - 1} onPress={() => open(n)}
            right={!n.read_at ? <Text variant="caption" accessibilityLabel={t("notifications.unread")} style={{ fontWeight: "800" }}>●</Text> : undefined} />
        ))}
      </Section>
      {data.some((n) => !n.read_at) ? <Button label={t("notifications.markAll")} variant="tinted" onPress={() => markRead.mutate(undefined)} /> : null}
    </Screen>
  );
}
