import { formatMoney } from "@nuva/domain";
import { router, Stack } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, View } from "react-native";
import { Badge, Button, Card, Chip, ChipRow, EmptyState, Screen, Text } from "@/design-system/components";
import { useSession } from "@/features/auth/SessionProvider";
import { useMyOrders } from "@/features/chat/hooks";

const HEADER = { headerShown: true, title: "", headerTransparent: true, headerBackButtonDisplayMode: "minimal" } as const; // constante: opciones estables

export default function MyOrdersScreen() {
  const { t } = useTranslation();
  const { session } = useSession();
  const me = session?.user.id;
  const { data = [], isLoading, isError, refetch } = useMyOrders();
  const [tab, setTab] = useState<"buyer" | "seller">("buyer");
  const list = data.filter((o) => (tab === "buyer" ? o.buyer_id === me : o.seller_id === me));
  return (
    <Screen title={t("orders.title")}>
      <Stack.Screen options={HEADER} />
      <ChipRow>
        <Chip label={t("orders.mine")} selected={tab === "buyer"} onPress={() => setTab("buyer")} />
        <Chip label={t("orders.sales")} selected={tab === "seller"} onPress={() => setTab("seller")} />
      </ChipRow>
      {isLoading ? <ActivityIndicator /> : null}
      {isError ? <Button label={t("common.retry")} variant="ghost" onPress={() => void refetch()} /> : null}
      {!isLoading && !isError && list.length === 0 ? <EmptyState title={t("orders.empty")} body={t("orders.emptyBody")} /> : null}
      {list.map((o) => (
        <Card key={o.id} onPress={() => router.push({ pathname: "/chat/[id]", params: { id: o.conversation_id } })}>
          <Text variant="headline">{o.listing_title}</Text>
          <Text variant="subhead" secondary>
            {o.quantity}× · {o.total_amount === null ? t("orders.toAgree") : formatMoney(o.total_amount, o.currency.trim())} · {t(`orders.methods.${o.payment_method}`)}
          </Text>
          <View style={{ flexDirection: "row" }}>
            <Badge label={t(`orders.status.${o.status}`)} tone={o.status === "completed" ? "success" : o.status === "rejected" || o.status === "cancelled" ? "error" : "info"} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}
