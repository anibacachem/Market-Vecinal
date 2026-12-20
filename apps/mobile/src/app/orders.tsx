import { formatMoney } from "@nuva/domain";
import { headerBlur } from "@/design-system/headerBlur";
import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, View } from "react-native";
import { Badge, Button, Chip, ChipRow, EmptyState, PressableScale, Screen, Text } from "@/design-system/components";
import { Platform } from "react-native";
import { useTheme } from "@/design-system/theme";
import { useSession } from "@/features/auth/SessionProvider";
import { useMyOrders } from "@/features/chat/hooks";

export default function MyOrdersScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { session } = useSession();
  const me = session?.user.id;
  const { data = [], isLoading, isError, refetch } = useMyOrders();
  const [tab, setTab] = useState<"buyer" | "seller">("buyer");
  const headerOptions = useMemo(
    () => ({ headerShown: true, title: t("orders.title"), headerTransparent: Platform.OS === "ios", ...headerBlur, headerShadowVisible: false, headerLargeTitle: Platform.OS === "ios", headerLargeTitleShadowVisible: false, headerLargeStyle: { backgroundColor: "transparent" }, headerBackButtonDisplayMode: "minimal" as const, headerTintColor: colors.primary }),
    [t, colors.primary],
  );
  const list = data.filter((o) => (tab === "buyer" ? o.buyer_id === me : o.seller_id === me));
  const open = list.filter((o) => ["requested", "accepted", "delivered"].includes(o.status));
  const past = list.filter((o) => !open.includes(o));

  const row = (o: (typeof list)[number]) => (
    <PressableScale key={o.id} accessibilityRole="button" accessibilityLabel={o.listing_title} scaleTo={0.98}
      onPress={() => router.push({ pathname: "/chat/[id]", params: { id: o.conversation_id } })}
      style={{ gap: spacing.xs, padding: spacing.md, borderRadius: 18, backgroundColor: colors.surface }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm }}>
        <Text variant="headline" numberOfLines={1} style={{ flex: 1 }}>{o.listing_title}</Text>
        <Badge label={t(`orders.status.${o.status}`)} tone={o.status === "completed" ? "success" : o.status === "rejected" || o.status === "cancelled" ? "error" : "info"} />
      </View>
      <Text variant="subhead" secondary>
        {o.quantity}× · {o.total_amount === null ? t("orders.toAgree") : formatMoney(o.total_amount, o.currency.trim())} · {t(`orders.methods.${o.payment_method}`)}
      </Text>
      <Text variant="caption" secondary>{new Date(o.created_at).toLocaleDateString("es-CL", { day: "numeric", month: "long" })}</Text>
    </PressableScale>
  );
  const section = (title: string, items: typeof list) =>
    items.length ? (
      <View style={{ gap: spacing.sm }}>
        <Text variant="footnote" secondary style={{ textTransform: "uppercase", letterSpacing: 0.5 }}>{title}</Text>
        {items.map(row)}
      </View>
    ) : null;

  return (
    <Screen>
      <Stack.Screen options={headerOptions} />
      <ChipRow>
        <Chip label={t("orders.mine")} selected={tab === "buyer"} onPress={() => setTab("buyer")} />
        <Chip label={t("orders.sales")} selected={tab === "seller"} onPress={() => setTab("seller")} />
      </ChipRow>
      {isLoading ? <ActivityIndicator /> : null}
      {isError ? <Button label={t("common.retry")} variant="ghost" onPress={() => void refetch()} /> : null}
      {!isLoading && !isError && list.length === 0 ? <EmptyState title={t("orders.empty")} body={t("orders.emptyBody")} /> : null}
      {section(t("orders.inProgress"), open)}
      {section(t("orders.history"), past)}
    </Screen>
  );
}
