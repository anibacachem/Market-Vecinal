import { Ionicons } from "@expo/vector-icons";
import { Icon } from "@/design-system/Icon";
import { formatMoney, paymentMethodsFor, type PaymentMethod } from "@nuva/domain";
import { orderRequestSchema } from "@nuva/validation";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Card, GlassBackground, IconButton, PressableScale, Text, TextField, haptic } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { ListingPhoto } from "@/features/catalog/components";
import { useListing } from "@/features/catalog/hooks";
import { useRequestOrder } from "@/features/chat/hooks";
import { ChatError, startConversation } from "@/features/chat/repository";

const METHOD_ICON: Record<PaymentMethod, keyof typeof Ionicons.glyphMap> = {
  cash: "cash-outline", transfer: "swap-horizontal-outline", external_link: "link-outline", free: "gift-outline", exchange: "repeat-outline",
};

export default function NewOrderScreen() {
  const { listingId } = useLocalSearchParams<{ listingId: string }>();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const { data: l, isLoading } = useListing(listingId);
  const request = useRequestOrder();
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const methods = useMemo(() => (l ? paymentMethodsFor(l.pricing, l.type) : []), [l]);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [error, setError] = useState<string | null>(null);
  const chosen = method ?? methods[0] ?? "cash";

  if (isLoading || !l) return <View style={{ flex: 1, justifyContent: "center", backgroundColor: colors.background }}><ActivityIndicator /></View>;
  const unit = l.pricing === "free" ? 0 : l.price_amount;
  const total = unit === null ? null : unit * quantity;
  const max = l.stock ?? 1;
  const showQuantity = l.stock !== null && l.stock > 1;

  const submit = () => {
    const parsed = orderRequestSchema.safeParse({ quantity: String(quantity), note });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? ""); return; }
    setError(null);
    request.mutate({ listingId: l.id, quantity: showQuantity ? quantity : 1, payment: chosen, note: parsed.data.note || undefined }, {
      onSuccess: async () => {
        haptic("success");
        try {
          const conv = await startConversation(l.id);
          router.replace({ pathname: "/chat/[id]", params: { id: conv } });
        } catch { router.back(); }
      },
      onError: (e) => {
        haptic("warning");
        const code = e instanceof ChatError ? e.code : "default";
        setError(t(`orders.errors.${code}`, { defaultValue: t("orders.errors.default") }));
        if (code === "order_exists") Alert.alert(t("orders.errors.order_exists"));
      },
    });
  };

  const stepBtn = (name: "remove" | "add", disabled: boolean, onPress: () => void, label: string) => (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} disabled={disabled} haptic="light" scaleTo={0.85} onPress={onPress}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.4 : 1 }}>
      <Icon name={name} size={22} color={colors.primary} />
    </PressableScale>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 160, gap: spacing.lg }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text variant="largeTitle" accessibilityRole="header" style={{ flex: 1 }}>{t("orders.newTitle")}</Text>
          <IconButton name="close-circle" label={t("common.cancel")} onPress={() => router.back()} />
        </View>

        <Card>
          <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
            <View style={{ width: 72 }}><ListingPhoto path={l.photos[0]} height={72} /></View>
            <View style={{ flex: 1 }}>
              <Text variant="headline" numberOfLines={2}>{l.title}</Text>
              <Text style={{ color: colors.primary, fontWeight: "700" }}>{unit === null ? t("orders.toAgree") : formatMoney(unit, l.currency.trim())}</Text>
            </View>
          </View>
        </Card>

        {showQuantity ? (
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View>
                <Text variant="headline">{t("orders.quantity")}</Text>
                <Text variant="footnote" secondary>{t("orders.available", { count: l.stock })}</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                {stepBtn("remove", quantity <= 1, () => setQuantity((q) => q - 1), "-")}
                <Text variant="title2" style={{ minWidth: 28, textAlign: "center" }} accessibilityLiveRegion="polite">{quantity}</Text>
                {stepBtn("add", quantity >= max, () => setQuantity((q) => q + 1), "+")}
              </View>
            </View>
          </Card>
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <Text variant="footnote" secondary style={{ textTransform: "uppercase", letterSpacing: 0.5 }}>{t("orders.payment")}</Text>
          {methods.map((m) => {
            const on = chosen === m;
            return (
              <PressableScale key={m} accessibilityRole="radio" accessibilityState={{ selected: on }} haptic="light" scaleTo={0.98} onPress={() => setMethod(m)}
                style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderRadius: 16, backgroundColor: on ? colors.primarySoft : colors.surface, borderWidth: 1.5, borderColor: on ? colors.primary : "transparent" }}>
                <Icon name={METHOD_ICON[m]} size={24} color={colors.primary} />
                <Text style={{ flex: 1, fontWeight: on ? "600" : "400" }}>{t(`orders.methods.${m}`)}</Text>
                <Icon name={on ? "radio-button-on" : "radio-button-off"} size={22} color={on ? colors.primary : colors.textSecondary} />
              </PressableScale>
            );
          })}
          <Text variant="footnote" secondary>{t("orders.paymentNotice")}</Text>
        </View>

        <TextField label={t("orders.note")} placeholder={t("orders.notePlaceholder")} value={note} onChangeText={setNote} multiline maxLength={500} style={{ minHeight: 88, textAlignVertical: "top" }} />
        {error ? <Text style={{ color: colors.error }} accessibilityRole="alert">{error}</Text> : null}
      </ScrollView>

      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: Math.max(insets.bottom, spacing.md), borderTopWidth: 0.5, borderTopColor: colors.separator }}>
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}><GlassBackground /></View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          <View>
            <Text variant="footnote" secondary>{t("orders.total")}</Text>
            <Text variant="title2">{total === null ? t("orders.toAgree") : formatMoney(total, l.currency.trim())}</Text>
          </View>
          <View style={{ flex: 1 }}><Button label={t("orders.submit")} onPress={submit} loading={request.isPending} haptic="success" /></View>
        </View>
      </View>
    </View>
  );
}
