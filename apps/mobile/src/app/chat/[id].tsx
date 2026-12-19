import { Ionicons } from "@expo/vector-icons";
import { formatMoney, orderActions, type OrderStatus } from "@nuva/domain";
import type { MessageRow, OrderRow } from "@nuva/validation";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Badge, Button, Card, IconButton, NavBar, PressableScale, Text, haptic } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useSession } from "@/features/auth/SessionProvider";
import { showMenu } from "@/features/chat/menu";
import {
  useBlockToggle, useBlocks, useConversationOrders, useInbox, useMessages, useOrderAction, useRatedOrders, useSendMessage,
} from "@/features/chat/hooks";
import { ChatError } from "@/features/chat/repository";

function OrderPanel({ order, me, rated }: { order: OrderRow; me: string; rated: boolean }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const act = useOrderAction();
  const role = order.buyer_id === me ? "buyer" : "seller";
  const actions = orderActions(order.status as OrderStatus, role, rated);
  const onError = (e: unknown) => {
    const code = e instanceof ChatError ? e.code : "default";
    haptic("warning");
    Alert.alert(t(`orders.errors.${code}`, { defaultValue: t("orders.errors.default") }));
  };
  const run = (action: "accept" | "decline" | "cancel" | "deliver" | "confirm") => act.mutate({ id: order.id, action }, { onError, onSuccess: () => haptic("success") });
  const confirm = (message: string, label: string, action: Parameters<typeof run>[0], destructive = false) =>
    Alert.alert(message, undefined, [{ text: t("common.cancel"), style: "cancel" }, { text: label, style: destructive ? "destructive" : "default", onPress: () => run(action) }]);

  const press = (a: (typeof actions)[number]) => {
    switch (a) {
      case "accept": return run("accept");
      case "decline": return confirm(t("orders.confirmDecline"), t("orders.actions.decline"), "decline", true);
      case "cancel": return confirm(t("orders.confirmCancel"), t("orders.actions.cancel"), "cancel", true);
      case "mark_delivered": return confirm(t("orders.confirmDelivered"), t("orders.actions.mark_delivered"), "deliver");
      case "confirm_received": return confirm(t("orders.confirmReceived"), t("orders.actions.confirm_received"), "confirm");
      case "rate": return router.push({ pathname: "/rate", params: { orderId: order.id } });
    }
  };
  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text variant="headline">{t("orders.newTitle")} · {order.quantity}×</Text>
        <Badge label={t(`orders.status.${order.status}`)} tone={order.status === "completed" ? "success" : order.status === "rejected" || order.status === "cancelled" ? "error" : "info"} />
      </View>
      <Text variant="subhead" secondary>
        {t(`orders.methods.${order.payment_method}`)} · {t("orders.total")}: {order.total_amount === null ? t("orders.toAgree") : formatMoney(order.total_amount, order.currency.trim())}
      </Text>
      {order.note ? <Text variant="subhead">{order.note}</Text> : null}
      <View style={{ gap: spacing.sm, marginTop: spacing.xs, flexDirection: "row", flexWrap: "wrap" }}>
        {actions.map((a, i) => (
          <View key={a} style={{ flexGrow: 1, flexBasis: "45%" }}><Button label={t(`orders.actions.${a}`)} variant={i === 0 ? "primary" : a === "cancel" || a === "decline" ? "destructive" : "tinted"} onPress={() => press(a)} loading={act.isPending} /></View>
        ))}
      </View>
    </Card>
  );
}

function Bubble({ m, mine, onLongPress }: { m: MessageRow; mine: boolean; onLongPress: () => void }) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  if (m.kind === "system") {
    return (
      <View style={{ alignItems: "center", paddingVertical: spacing.xs }}>
        <Text variant="footnote" secondary style={{ textAlign: "center" }}>{t(`chat.system.${m.body}`, { defaultValue: "" })}</Text>
      </View>
    );
  }
  return (
    <Pressable onLongPress={mine ? undefined : onLongPress} delayLongPress={350} accessibilityRole="text" style={{ alignItems: mine ? "flex-end" : "flex-start" }}>
      <View style={{ maxWidth: "80%", paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: 20, borderBottomRightRadius: mine ? 6 : 20, borderBottomLeftRadius: mine ? 20 : 6, backgroundColor: mine ? colors.primary : colors.surface }}>
        <Text style={{ color: mine ? colors.onPrimary : colors.textPrimary }}>{m.body}</Text>
        <Text variant="caption" style={{ color: mine ? colors.onPrimary : colors.textSecondary, opacity: 0.75, alignSelf: "flex-end" }}>
          {new Date(m.created_at).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
        </Text>
      </View>
    </Pressable>
  );
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { session } = useSession();
  const insets = useSafeAreaInsets();
  const me = session?.user.id ?? "";
  const { data: inbox = [] } = useInbox();
  const info = inbox.find((c) => c.id === id);
  const { messages, fetchNextPage, hasNextPage, isLoading, isError } = useMessages(id);
  const send = useSendMessage(id);
  const { data: orders = [] } = useConversationOrders(id);
  const { data: rated = [] } = useRatedOrders();
  const { data: blocks = [] } = useBlocks();
  const block = useBlockToggle();
  const [text, setText] = useState("");

  const counterpartId = info?.counterpart_id;
  const blocked = !!counterpartId && blocks.includes(counterpartId);
  const order = orders.find((o) => o.status === "requested" || o.status === "accepted" || o.status === "delivered") ?? orders.find((o) => o.status === "completed" && !rated.includes(o.id));

  const submit = () => {
    const body = text.trim();
    if (!body || send.isPending) return;
    setText("");
    send.mutate(body, {
      onSuccess: () => haptic("light"),
      onError: (e) => {
        setText(body);
        const code = e instanceof ChatError ? e.code : "default";
        Alert.alert(t(`chat.errors.${code}`, { defaultValue: t("chat.sendError") }));
      },
    });
  };

  const menu = () => {
    if (!counterpartId || !info) return;
    showMenu(info.counterpart_name, [
      { label: t("report.menu.report"), onPress: () => router.push({ pathname: "/report", params: { type: "user", targetId: counterpartId, communityId: info.community_id } }) },
      blocked
        ? { label: t("report.menu.unblock"), onPress: () => block.mutate({ userId: counterpartId, block: false }) }
        : {
            label: t("report.menu.block"), destructive: true,
            onPress: () => Alert.alert(t("report.confirmBlock"), undefined, [
              { text: t("common.cancel"), style: "cancel" },
              { text: t("report.menu.block"), style: "destructive", onPress: () => block.mutate({ userId: counterpartId, block: true }, { onSuccess: () => haptic("success") }) },
            ]),
          },
    ], t("common.cancel"));
  };

  const reportMessage = (m: MessageRow) =>
    router.push({ pathname: "/report", params: { type: "message", targetId: String(m.id) } });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <NavBar
        title={info?.counterpart_name || t("catalog.neighbor")}
        subtitle={info ? `${info.i_am_seller ? t("chat.youSeller") : t("chat.youBuyer")} · ${info.listing_title}` : undefined}
        right={<IconButton name="ellipsis-horizontal-circle" label="Más acciones" onPress={menu} />}
      />
      {order ? <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}><OrderPanel order={order} me={me} rated={rated.includes(order.id)} /></View> : null}
      {isLoading ? <View style={{ flex: 1, justifyContent: "center" }}><ActivityIndicator /></View> : null}
      {isError ? <Text style={{ padding: spacing.lg }}>{t("chat.notFound")}</Text> : null}
      <FlatList
        inverted
        data={messages}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onEndReachedThreshold={0.3}
        onEndReached={() => { if (hasNextPage) void fetchNextPage(); }}
        renderItem={({ item }) => <Bubble m={item} mine={item.sender_id === me} onLongPress={() => reportMessage(item)} />}
        ListFooterComponent={
          <View style={{ paddingBottom: spacing.md }}>
            <Text variant="footnote" secondary style={{ textAlign: "center" }}>{t("chat.safetyNote")}</Text>
          </View>
        }
      />
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.sm, padding: spacing.sm, paddingBottom: spacing.sm + (Platform.OS === "ios" ? Math.min(insets.bottom, 12) : 0), borderTopWidth: 0.5, borderTopColor: colors.separator, backgroundColor: colors.glassSolid }}>
        <TextInput
          accessibilityLabel={t("chat.placeholder")}
          placeholder={t("chat.placeholder")}
          placeholderTextColor={colors.textSecondary}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={2000}
          editable={!blocked}
          style={{ flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, paddingHorizontal: spacing.lg, paddingTop: 12, paddingBottom: 12, backgroundColor: colors.surface, color: colors.textPrimary, fontSize: 17 }}
        />
        <PressableScale accessibilityRole="button" accessibilityLabel={t("chat.send")} onPress={submit} disabled={!text.trim() || blocked} scaleTo={0.88} style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: text.trim() && !blocked ? colors.primary : colors.fill }}>
          <Ionicons name="arrow-up" size={22} color={text.trim() && !blocked ? colors.onPrimary : colors.textSecondary} />
        </PressableScale>
      </View>
    </KeyboardAvoidingView>
  );
}
