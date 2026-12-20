import { authorActions, isAvailableToday, type ListingStatus } from "@nuva/domain";
import { Stack, router } from "expo-router";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, View } from "react-native";
import { Badge, Button, EmptyState, IconButton, PressableScale, Screen, ScreenTitle, Text } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { ListingPhoto, usePriceLabel } from "@/features/catalog/components";
import { useAvailableToday, useMyListings, useRenew, useSetStatus } from "@/features/catalog/hooks";
import type { ListingWithMedia } from "@/features/catalog/repository";
import { CatalogError } from "@/features/catalog/repository";
import { showMenu, type MenuOption } from "@/features/chat/menu";

const ACTION_LABEL: Partial<Record<ListingStatus, string>> = { paused: "mine.pause", active: "mine.resume", sold: "mine.markSold", archived: "mine.archive" };

export default function MyListingsScreen() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { data = [], isLoading, isError, refetch } = useMyListings();
  const price = usePriceLabel();
  const setStatus = useSetStatus();
  const renew = useRenew();
  const today = useAvailableToday();
  const headerOptions = useMemo(
    () => ({ headerRight: () => <IconButton name="add-circle" label={t("mine.create")} onPress={() => router.push("/listing/edit")} /> }),
    [t],
  );

  const onError = (e: unknown) => {
    const code = e instanceof CatalogError ? e.code : "default";
    Alert.alert(t(`mine.errors.${code}`, { defaultValue: t("mine.errors.default") }));
  };
  const change = (l: ListingWithMedia, status: ListingStatus) => {
    const run = () => setStatus.mutate({ id: l.id, status }, { onError });
    if (status === "archived") Alert.alert(t("mine.confirmArchive"), undefined, [{ text: t("common.cancel"), style: "cancel" }, { text: t("mine.archive"), style: "destructive", onPress: run }]);
    else run();
  };
  const openMenu = (l: ListingWithMedia) => {
    const onToday = isAvailableToday(l);
    const opts: MenuOption[] = [];
    if (["draft", "active", "paused", "out_of_stock", "reserved"].includes(l.status)) opts.push({ label: t("mine.edit"), onPress: () => router.push({ pathname: "/listing/edit", params: { id: l.id } }) });
    if (l.status === "active") opts.push({ label: onToday ? t("mine.todayOff") : t("mine.todayOn"), onPress: () => today.mutate({ id: l.id, on: !onToday }, { onError }) });
    if (["expired", "active", "paused"].includes(l.status)) opts.push({ label: t("mine.renew"), onPress: () => renew.mutate(l.id, { onError }) });
    for (const s of authorActions(l.status)) opts.push({ label: t(ACTION_LABEL[s] ?? "mine.edit"), destructive: s === "archived", onPress: () => change(l, s) });
    showMenu(l.title, opts, t("common.cancel"));
  };

  return (
    <Screen>
      <Stack.Screen options={headerOptions} />
      <ScreenTitle right={<IconButton name="add-circle" label={t("mine.create")} onPress={() => router.push("/listing/edit")} />}>{t("mine.title")}</ScreenTitle>
      {isLoading ? <ActivityIndicator /> : null}
      {isError ? <Button label={t("common.retry")} variant="ghost" onPress={() => void refetch()} /> : null}
      {!isLoading && !isError && data.length === 0 ? (
        <EmptyState title={t("mine.empty")} body={t("placeholders.publish")}>
          <Button label={t("mine.create")} onPress={() => router.push("/listing/edit")} />
        </EmptyState>
      ) : null}
      {data.map((l) => (
        <PressableScale
          key={l.id}
          accessibilityRole="button"
          accessibilityLabel={l.title}
          scaleTo={0.98}
          onPress={() => router.push({ pathname: "/listing/[id]", params: { id: l.id } })}
          style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
        >
          <View style={{ width: 84 }}><ListingPhoto path={l.photos[0]} height={84} /></View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="headline" numberOfLines={2}>{l.title}</Text>
            <Text secondary>{price(l)}</Text>
            <View style={{ flexDirection: "row" }}><Badge label={t(`catalog.status.${l.status}`)} tone={l.status === "active" ? "success" : "warning"} /></View>
          </View>
          <IconButton name="ellipsis-horizontal-circle" label={l.title} onPress={() => openMenu(l)} />
        </PressableScale>
      ))}
    </Screen>
  );
}
