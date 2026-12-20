import { isAvailable, isAvailableToday } from "@nuva/domain";
import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, FlatList, View, useWindowDimensions } from "react-native";
import { Avatar, Badge, Button, Card, EmptyState, GlassBackground, IconButton, PressableScale, Screen, Text } from "@/design-system/components";
import { showMenu } from "@/features/chat/menu";
import { shareListing } from "@/features/share/links";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScrollView } from "react-native";
import { useTheme } from "@/design-system/theme";
import { FavoriteButton, usePriceLabel } from "@/features/catalog/components";
import { useListing, useSignedUrls } from "@/features/catalog/hooks";
import { useSession } from "@/features/auth/SessionProvider";
import { useRatingSummary, useStartConversation } from "@/features/chat/hooks";
import { ChatError } from "@/features/chat/repository";

function Gallery({ paths }: { paths: string[] }) {
  const { colors } = useTheme();
  const { width: full } = useWindowDimensions();
  const width = Math.min(full, 640);
  const [page, setPage] = useState(0);
  const { data } = useSignedUrls(paths);
  if (paths.length === 0) return <View style={{ width, height: width * 0.8, backgroundColor: colors.surfaceMuted }} />;
  return (
    <View>
      <FlatList
        horizontal pagingEnabled showsHorizontalScrollIndicator={false} data={paths} keyExtractor={(p) => p}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <View style={{ width, height: width, backgroundColor: colors.surfaceMuted }}>
            {data?.[item] ? <Image source={{ uri: data[item] }} style={{ flex: 1 }} contentFit="cover" transition={150} accessibilityIgnoresInvertColors /> : null}
          </View>
        )}
      />
      {paths.length > 1 ? (
        <View style={{ position: "absolute", bottom: 28, alignSelf: "center", flexDirection: "row", gap: 6 }}>
          {paths.map((p, i) => <View key={p} style={{ width: i === page ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === page ? "#fff" : "rgba(255,255,255,0.6)" }} />)}
        </View>
      ) : null}
    </View>
  );
}

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { session } = useSession();
  const price = usePriceLabel();
  const { data: l, isLoading, isError } = useListing(id);
  const start = useStartConversation();
  const insets = useSafeAreaInsets();
  const openMenu = (x: { id: string; author_id: string; community_id: string }) =>
    showMenu(undefined, [
      { label: t("share.action"), onPress: () => void shareListing(t, l?.title ?? "", x.id) },
      { label: t("report.menu.report"), onPress: () => router.push({ pathname: "/report", params: { type: "listing", targetId: x.id } }) },
      { label: t("report.menu.block"), destructive: true, onPress: () => router.push({ pathname: "/report", params: { type: "user", targetId: x.author_id, communityId: x.community_id } }) },
    ], t("common.cancel"));
  const { data: rating } = useRatingSummary(l?.author_id ?? "");
  // Estable entre renders: opciones nuevas en cada render provocan un bucle infinito en el header.
  const headerOptions = useMemo(
    () => ({
      headerShown: true, title: "", headerTransparent: true, headerBackButtonDisplayMode: "minimal" as const,
      // Solo se crea el botón (y su círculo de vidrio nativo) si hay acciones; en publicaciones propias no hay ninguna.
      headerRight: l && l.author_id !== session?.user.id ? () => <IconButton name="ellipsis-horizontal-circle" label="Más acciones" onPress={() => openMenu(l)} /> : undefined,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [l, session?.user.id],
  );

  if (isLoading) return <Screen><ActivityIndicator /></Screen>;
  if (isError || !l) return <Screen><EmptyState title={t("catalog.loadError")} body="" /></Screen>;

  const mine = l.author_id === session?.user.id;
  const soldOut = l.status === "out_of_stock" || (l.stock !== null && l.stock <= 0);
  const attrs = l.attributes as Record<string, unknown>;
  const str = (k: string) => (typeof attrs[k] === "string" && attrs[k] ? (attrs[k] as string) : null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={headerOptions} />
      <ScrollView contentInsetAdjustmentBehavior="never" contentContainerStyle={{ paddingBottom: 140 }}>
        <View>
          <Gallery paths={l.photos} />
          <View style={{ position: "absolute", right: spacing.md, bottom: 20 + spacing.sm }}><FavoriteButton listing={l} overlay /></View>
        </View>
        <View style={{ marginTop: -20, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.background, padding: spacing.lg, gap: spacing.md }}>
          <Text variant="title">{l.title}</Text>
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
            <Badge label={t(`catalog.types.${l.type}`)} tone="info" />
            {l.condition ? <Badge label={t(`catalog.condition.${l.condition}`)} tone="info" /> : null}
            {soldOut ? <Badge label={t("catalog.soldOut")} tone="warning" /> : null}
            {isAvailableToday(l) && !soldOut ? <Badge label={t("catalog.today")} tone="success" /> : null}
            {!isAvailable(l) && !soldOut ? <Badge label={t(`catalog.status.${l.status}`)} tone="warning" /> : null}
            {attrs.made_to_order ? <Badge label={t("catalog.madeToOrder")} tone="warning" /> : null}
          </View>
          <PressableScale accessibilityRole="button" accessibilityLabel={t("seller.open", { name: l.authorName || t("catalog.neighbor") })} scaleTo={0.98}
            onPress={() => router.push({ pathname: "/seller/[id]", params: { id: l.author_id } })}>
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <Avatar name={l.authorName || t("catalog.neighbor")} size={44} />
              <View style={{ flex: 1 }}>
                <Text variant="headline">{l.authorName || t("catalog.neighbor")}</Text>
                <Text variant="footnote" secondary>
                  {rating && rating.total > 0
                    ? `${t("rating.summary", { avg: Number(rating.average).toFixed(1), count: rating.total })} · ${t("rating.sales", { count: rating.completed_sales })}`
                    : t("rating.none")}
                </Text>
              </View>
            </View>
          </Card>
          </PressableScale>
          {l.description ? <Text>{l.description}</Text> : null}
          {str("ingredients") ? (
            <Card>
              <Text variant="headline">{t("catalog.ingredients")}</Text>
              <Text>{str("ingredients")}</Text>
              {str("allergens") ? <><Text variant="headline">{t("catalog.allergens")}</Text><Text>{str("allergens")}</Text></> : null}
              <Text variant="caption" secondary>{t("catalog.foodNotice")}</Text>
            </Card>
          ) : null}
          {str("modality") || str("schedule") ? <Card>{str("modality") ? <Text>{str("modality")}</Text> : null}{str("schedule") ? <Text secondary>{str("schedule")}</Text> : null}</Card> : null}
          {str("exchange_for") ? <Card><Text secondary>{t("listingForm.exchangeFor")}</Text><Text>{str("exchange_for")}</Text></Card> : null}
          {l.expires_at ? <Text variant="caption" secondary>{t("catalog.expiresOn", { date: new Date(l.expires_at).toLocaleDateString("es-CL") })}</Text> : null}
        </View>
      </ScrollView>

      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: Math.max(insets.bottom, spacing.md), borderTopWidth: 0.5, borderTopColor: colors.separator }}>
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}><GlassBackground /></View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          <View style={{ flexShrink: 1 }}>
            <Text variant="title2">{price(l)}</Text>
          </View>
          {mine ? (
            <View style={{ flex: 1 }}><Button label={t("mine.edit")} onPress={() => router.push({ pathname: "/listing/edit", params: { id: l.id } })} /></View>
          ) : (
            <View style={{ flex: 1, flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Button
                  label={t("chat.ask")}
                  variant="tinted"
                  loading={start.isPending}
                  onPress={() => start.mutate(l.id, {
                    onSuccess: (conv) => router.push({ pathname: "/chat/[id]", params: { id: conv } }),
                    onError: (e) => Alert.alert(t(`orders.errors.${e instanceof ChatError ? e.code : "default"}`, { defaultValue: t("orders.errors.default") })),
                  })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button label={t("orders.newTitle")} haptic="light" disabled={!isAvailable(l)} onPress={() => router.push({ pathname: "/order/new", params: { listingId: l.id } })} />
              </View>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
