import { authorActions, isAvailableToday, type ListingStatus } from "@nuva/domain";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, View } from "react-native";
import { Badge, Button, Card, EmptyState, Screen, Text } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { usePriceLabel } from "@/features/catalog/components";
import { useAvailableToday, useMyListings, useRenew, useSetStatus } from "@/features/catalog/hooks";
import type { ListingWithMedia } from "@/features/catalog/repository";
import { CatalogError } from "@/features/catalog/repository";

const ACTION_LABEL: Partial<Record<ListingStatus, string>> = { paused: "mine.pause", active: "mine.resume", sold: "mine.markSold", archived: "mine.archive" };

export default function MyListingsScreen() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { data = [], isLoading, isError, refetch } = useMyListings();
  const price = usePriceLabel();
  const setStatus = useSetStatus();
  const renew = useRenew();
  const today = useAvailableToday();

  const onError = (e: unknown) => {
    const code = e instanceof CatalogError ? e.code : "default";
    Alert.alert(t(`mine.errors.${code}`, { defaultValue: t("mine.errors.default") }));
  };
  const change = (l: ListingWithMedia, status: ListingStatus) => {
    const run = () => setStatus.mutate({ id: l.id, status }, { onError });
    if (status === "archived") Alert.alert(t("mine.confirmArchive"), undefined, [{ text: t("common.cancel"), style: "cancel" }, { text: t("mine.archive"), style: "destructive", onPress: run }]);
    else run();
  };

  return (
    <Screen>
      <Text variant="title">{t("mine.title")}</Text>
      <Button label={t("mine.create")} onPress={() => router.push("/listing/edit")} />
      {isLoading ? <ActivityIndicator /> : null}
      {isError ? <Button label={t("common.retry")} variant="ghost" onPress={() => void refetch()} /> : null}
      {!isLoading && !isError && data.length === 0 ? <EmptyState title={t("mine.empty")} body={t("placeholders.publish")} /> : null}
      {data.map((l) => {
        const onToday = isAvailableToday(l);
        return (
          <Card key={l.id}>
            <Text variant="subtitle" onPress={() => router.push({ pathname: "/listing/[id]", params: { id: l.id } })} accessibilityRole="link">{l.title}</Text>
            <Text secondary>{price(l)}</Text>
            <Badge label={t(`catalog.status.${l.status}`)} tone={l.status === "active" ? "success" : "warning"} />
            <View style={{ gap: spacing.sm }}>
              {l.status === "draft" || l.status === "active" || l.status === "paused" || l.status === "out_of_stock" || l.status === "reserved" ? (
                <Button label={t("mine.edit")} variant="ghost" onPress={() => router.push({ pathname: "/listing/edit", params: { id: l.id } })} />
              ) : null}
              {l.status === "active" ? (
                <Button label={onToday ? t("mine.todayOff") : t("mine.todayOn")} variant="ghost" onPress={() => today.mutate({ id: l.id, on: !onToday }, { onError })} />
              ) : null}
              {(l.status === "expired" || l.status === "active" || l.status === "paused") ? (
                <Button label={t("mine.renew")} variant="ghost" onPress={() => renew.mutate(l.id, { onError })} />
              ) : null}
              {authorActions(l.status).map((s) => (
                <Button key={s} label={t(ACTION_LABEL[s] ?? "mine.edit")} variant="ghost" onPress={() => change(l, s)} />
              ))}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
