import { formatMoney, paymentMethodsFor, type PaymentMethod } from "@nuva/domain";
import { orderRequestSchema } from "@nuva/validation";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, View } from "react-native";
import { Button, Card, Chip, ChipRow, Screen, Text, TextField, haptic } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useListing } from "@/features/catalog/hooks";
import { useRequestOrder } from "@/features/chat/hooks";
import { ChatError, startConversation } from "@/features/chat/repository";

export default function NewOrderScreen() {
  const { listingId } = useLocalSearchParams<{ listingId: string }>();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { data: l, isLoading } = useListing(listingId);
  const request = useRequestOrder();
  const [quantity, setQuantity] = useState("1");
  const [note, setNote] = useState("");
  const methods = useMemo(() => (l ? paymentMethodsFor(l.pricing, l.type) : []), [l]);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [error, setError] = useState<string | null>(null);
  const chosen = method ?? methods[0] ?? "cash";

  if (isLoading || !l) return <Screen><ActivityIndicator /></Screen>;
  const parsed = orderRequestSchema.safeParse({ quantity, note });
  const qty = parsed.success ? Number(parsed.data.quantity) : 0;
  const unit = l.pricing === "free" ? 0 : l.price_amount;
  const total = unit === null ? null : unit * qty;
  const showQuantity = l.stock !== null;

  const submit = () => {
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? ""); return; }
    setError(null);
    request.mutate({ listingId: l.id, quantity: showQuantity ? qty : 1, payment: chosen, note: parsed.data.note || undefined }, {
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

  return (
    <Screen title={t("orders.newTitle")}>
      <Card>
        <Text variant="headline">{l.title}</Text>
        <Text secondary>{unit === null ? t("orders.toAgree") : formatMoney(unit, l.currency.trim())}</Text>
      </Card>
      {showQuantity ? <TextField label={`${t("orders.quantity")} (${l.stock})`} value={quantity} onChangeText={setQuantity} keyboardType="number-pad" /> : null}
      <View style={{ gap: spacing.sm }}>
        <Text variant="footnote" secondary>{t("orders.payment")}</Text>
        <ChipRow>
          {methods.map((m) => <Chip key={m} label={t(`orders.methods.${m}`)} selected={chosen === m} onPress={() => setMethod(m)} />)}
        </ChipRow>
        <Text variant="footnote" secondary>{t("orders.paymentNotice")}</Text>
      </View>
      <TextField label={t("orders.note")} placeholder={t("orders.notePlaceholder")} value={note} onChangeText={setNote} multiline maxLength={500} style={{ minHeight: 88, textAlignVertical: "top" }} />
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text variant="headline">{t("orders.total")}</Text>
          <Text variant="headline">{total === null ? t("orders.toAgree") : formatMoney(total, l.currency.trim())}</Text>
        </View>
      </Card>
      {error ? <Text style={{ color: colors.error }} accessibilityRole="alert">{error}</Text> : null}
      <Button label={t("orders.submit")} onPress={submit} loading={request.isPending} haptic="success" />
      <Button label={t("common.cancel")} variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
