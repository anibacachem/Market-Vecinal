import { authorActions, isAvailableToday, type ListingStatus } from "@nuva/domain";
import { router } from "expo-router";
import { useFreshOnReturn } from "@/hooks/useFreshOnReturn";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Badge, Button, EmptyState, GlassBackground, IconButton, PressableScale, Screen, Text } from "@/design-system/components";
import { Icon } from "@/design-system/Icon";
import { useTheme } from "@/design-system/theme";
import { ListingPhoto, usePriceLabel } from "@/features/catalog/components";
import { useAvailableToday, useMyListings, useRenew, useSetStatus } from "@/features/catalog/hooks";
import type { ListingWithMedia } from "@/features/catalog/repository";
import { CatalogError } from "@/features/catalog/repository";
import { showMenu, type MenuOption } from "@/features/chat/menu";

const ACTION_LABEL: Partial<Record<ListingStatus, string>> = { paused: "mine.pause", active: "mine.resume", sold: "mine.markSold", archived: "mine.archive" };

export default function MyListingsScreen() {
  const fresh = useFreshOnReturn();
  const { t } = useTranslation();
  const { spacing, colors } = useTheme();
  const { data = [], isLoading, isError, refetch } = useMyListings();
  const price = usePriceLabel();
  const setStatus = useSetStatus();
  const renew = useRenew();
  const today = useAvailableToday();
  const insets = useSafeAreaInsets();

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
    <View style={{ flex: 1 }}>
    <Screen resetKey={fresh}>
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
    {/* Botón flotante de cristal sobre la barra de pestañas (misma posición y estilo que el de búsqueda) */}
    <View pointerEvents="box-none" style={{ position: "absolute", right: spacing.lg, bottom: insets.bottom + (Platform.OS === "android" ? 92 : 64) }}>
      <PressableScale accessibilityRole="button" accessibilityLabel={t("mine.create")} haptic="light" onPress={() => router.push("/listing/edit")}
        style={{ width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: 1, borderColor: colors.separator, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}><GlassBackground /></View>
        <Icon name="add" size={26} color={colors.primary} />
      </PressableScale>
    </View>
    </View>
  );
}
