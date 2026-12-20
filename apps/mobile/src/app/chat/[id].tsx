import { Ionicons } from "@expo/vector-icons";
import { formatMoney, orderActions, type OrderStatus } from "@nuva/domain";
import type { MessageRow, OrderRow } from "@nuva/validation";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Badge, Button, Card, IconButton, NavBar, PressableScale, Text, haptic } from "@/design-system/components";
import { centered } from "@/design-system/layout";
import { useTheme } from "@/design-system/theme";
import { useSession } from "@/features/auth/SessionProvider";
import { showMenu } from "@/features/chat/menu";
import {
  useBlockToggle, useBlocks, useConversationOrders, useInbox, useMessages, useOrderAction, useRatedOrders, useSendMessage,
} from "@/features/chat/hooks";
import { ChatError } from "@/features/chat/repository";
import { ListingPhoto, usePriceLabel } from "@/features/catalog/components";
import { useListing } from "@/features/catalog/hooks";

function OrderPanel({ order, me, rated }: { order: OrderRow; me: string; rated: boolean }) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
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
  const steps = ["requested", "accepted", "delivered", "completed"] as const;
  const idx = steps.indexOf(order.status as (typeof steps)[number]);
  const closed = idx === -1;
  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text variant="headline">{order.quantity}× · {order.total_amount === null ? t("orders.toAgree") : formatMoney(order.total_amount, order.currency.trim())}</Text>
        {closed ? <Badge label={t(`orders.status.${order.status}`)} tone="error" /> : null}
      </View>
      <Text variant="footnote" secondary>{t(`orders.methods.${order.payment_method}`)}{order.note ? ` · ${order.note}` : ""}</Text>
      {!closed ? (
        <View style={{ flexDirection: "row", alignItems: "flex-start", marginTop: spacing.xs }} accessibilityLabel={t(`orders.status.${order.status}`)}>
          {steps.map((st, i) => (
            <View key={st} style={{ flex: 1, alignItems: "center", gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", alignSelf: "stretch" }}>
                <View style={{ flex: 1, height: 3, backgroundColor: i === 0 ? "transparent" : i <= idx ? colors.primary : colors.fill }} />
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: i <= idx ? colors.primary : colors.fill }} />
                <View style={{ flex: 1, height: 3, backgroundColor: i === steps.length - 1 ? "transparent" : i < idx ? colors.primary : colors.fill }} />
              </View>
              <Text variant="caption" style={{ color: i === idx ? colors.primary : colors.textSecondary, fontWeight: i === idx ? "700" : "500" }} numberOfLines={1}>{t(`orders.status.${st}`)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {actions.length > 0 ? (
        <View style={{ gap: spacing.sm, marginTop: spacing.xs, flexDirection: "row", flexWrap: "wrap" }}>
          {actions.map((a, i) => (
            <View key={a} style={{ flexGrow: 1, flexBasis: "45%" }}>
              <Button label={t(`orders.actions.${a}`)} variant={i === 0 ? "primary" : a === "cancel" || a === "decline" ? "destructive" : "tinted"} onPress={() => press(a)} loading={act.isPending} />
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Hoy";
  if (d.toDateString() === y.toDateString()) return "Ayer";
  return d.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" });
}

function Bubble({ m, older, mine, onLongPress }: { m: MessageRow; older?: MessageRow; mine: boolean; onLongPress: () => void }) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const newDay = !older || new Date(older.created_at).toDateString() !== new Date(m.created_at).toDateString();
  const sameSender = !!older && older.kind === "text" && older.sender_id === m.sender_id && !newDay;
  const stamp = newDay ? (
    <View style={{ alignItems: "center", paddingVertical: spacing.sm }}>
      <Text variant="caption" secondary style={{ textTransform: "capitalize" }}>{dayLabel(m.created_at)}</Text>
    </View>
  ) : null;
  if (m.kind === "system") {
    return (
      <View>
        {stamp}
        <View style={{ alignSelf: "center", backgroundColor: colors.primarySoft, borderRadius: 14, paddingHorizontal: spacing.md, paddingVertical: 6, marginVertical: 2 }}>
          <Text variant="footnote" style={{ color: colors.primary, textAlign: "center", fontWeight: "600" }}>{t(`chat.system.${m.body}`, { defaultValue: "" })}</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={{ marginTop: sameSender ? -4 : 0 }}>
      {stamp}
      <Pressable onLongPress={mine ? undefined : onLongPress} delayLongPress={350} accessibilityRole="text" style={{ alignItems: mine ? "flex-end" : "flex-start" }}>
        <View style={{ maxWidth: "80%", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderBottomRightRadius: mine ? 6 : 20, borderBottomLeftRadius: mine ? 20 : 6, backgroundColor: mine ? colors.primary : colors.primarySoft }}>
          <Text style={{ color: mine ? colors.onPrimary : colors.textPrimary }}>{m.body}</Text>
          <Text variant="caption" style={{ color: mine ? colors.onPrimary : colors.textSecondary, opacity: 0.75, alignSelf: "flex-end" }}>
            {new Date(m.created_at).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
          </Text>
        </View>
      </Pressable>
    </View>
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
  const { data: listing } = useListing(info?.listing_id ?? "");
  const price = usePriceLabel();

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
      {listing ? (
        <PressableScale accessibilityRole="button" accessibilityLabel={listing.title} scaleTo={0.98} onPress={() => router.push({ pathname: "/listing/[id]", params: { id: listing.id } })}
          style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, marginHorizontal: spacing.lg, marginTop: spacing.sm, padding: spacing.sm, borderRadius: 16, backgroundColor: colors.primarySoft }}>
          <View style={{ width: 48 }}><ListingPhoto path={listing.photos[0]} height={48} /></View>
          <View style={{ flex: 1 }}>
            <Text variant="subhead" numberOfLines={1} style={{ fontWeight: "600" }}>{listing.title}</Text>
            <Text variant="footnote" style={{ color: colors.primary, fontWeight: "700" }}>{price(listing)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </PressableScale>
      ) : null}
      {order ? <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}><OrderPanel order={order} me={me} rated={rated.includes(order.id)} /></View> : null}
      {isLoading ? <View style={{ flex: 1, justifyContent: "center" }}><ActivityIndicator /></View> : null}
      {isError ? <Text style={{ padding: spacing.lg }}>{t("chat.notFound")}</Text> : null}
      <FlatList
        inverted
        data={messages}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, ...centered() }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onEndReachedThreshold={0.3}
        onEndReached={() => { if (hasNextPage) void fetchNextPage(); }}
        renderItem={({ item, index }) => <Bubble m={item} older={messages[index + 1]} mine={item.sender_id === me} onLongPress={() => reportMessage(item)} />}
        ListFooterComponent={
          <View style={{ paddingBottom: spacing.md }}>
            <Text variant="footnote" secondary style={{ textAlign: "center" }}>{t("chat.safetyNote")}</Text>
          </View>
        }
      />
      {messages.every((m) => m.kind === "system") && !isLoading && info && !info.i_am_seller ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
          {(t("chat.quickReplies", { returnObjects: true }) as string[]).map((q) => (
            <Pressable key={q} accessibilityRole="button" onPress={() => setText(q)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: colors.primarySoft }}>
              <Text variant="subhead" style={{ color: colors.primary, fontWeight: "600" }}>{q}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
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
          style={{ flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, paddingHorizontal: spacing.lg, paddingTop: 12, paddingBottom: 12, backgroundColor: colors.primarySoft, color: colors.textPrimary, fontSize: 17 }}
        />
        <PressableScale accessibilityRole="button" accessibilityLabel={t("chat.send")} onPress={submit} disabled={!text.trim() || blocked} scaleTo={0.88} style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: text.trim() && !blocked ? colors.primary : colors.fill }}>
          <Ionicons name="arrow-up" size={22} color={text.trim() && !blocked ? colors.onPrimary : colors.textSecondary} />
        </PressableScale>
      </View>
    </KeyboardAvoidingView>
  );
}
