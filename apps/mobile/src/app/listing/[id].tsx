import { isAvailable, isAvailableToday } from "@nuva/domain";
import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, View, useWindowDimensions } from "react-native";
import { Badge, Button, Card, EmptyState, Screen, Text } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { FavoriteButton, usePriceLabel } from "@/features/catalog/components";
import { useListing, useSignedUrls } from "@/features/catalog/hooks";
import { useSession } from "@/features/auth/SessionProvider";

function Gallery({ paths }: { paths: string[] }) {
  const { colors, radii } = useTheme();
  const { width } = useWindowDimensions();
  const { data } = useSignedUrls(paths);
  const size = width - 32;
  if (paths.length === 0) return <View style={{ height: 200, borderRadius: radii.lg, backgroundColor: colors.surfaceMuted }} />;
  return (
    <FlatList
      horizontal pagingEnabled showsHorizontalScrollIndicator={false} data={paths} keyExtractor={(p) => p}
      snapToInterval={size + 8} decelerationRate="fast" contentContainerStyle={{ gap: 8 }}
      renderItem={({ item }) => (
        <View style={{ width: size, height: size * 0.75, borderRadius: radii.lg, overflow: "hidden", backgroundColor: colors.surfaceMuted }}>
          {data?.[item] ? <Image source={{ uri: data[item] }} style={{ flex: 1 }} contentFit="cover" transition={150} accessibilityIgnoresInvertColors /> : null}
        </View>
      )}
    />
  );
}

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { session } = useSession();
  const price = usePriceLabel();
  const { data: l, isLoading, isError } = useListing(id);
  // Estable entre renders: opciones nuevas en cada render provocan un bucle infinito en el header.
  const headerOptions = useMemo(
    () => ({ headerShown: true, title: l?.title ?? "", headerRight: l ? () => <FavoriteButton listing={l} /> : undefined }),
    [l],
  );

  if (isLoading) return <Screen><ActivityIndicator /></Screen>;
  if (isError || !l) return <Screen><EmptyState title={t("catalog.loadError")} body="" /></Screen>;

  const mine = l.author_id === session?.user.id;
  const soldOut = l.status === "out_of_stock" || (l.stock !== null && l.stock <= 0);
  const attrs = l.attributes as Record<string, unknown>;
  const str = (k: string) => (typeof attrs[k] === "string" && attrs[k] ? (attrs[k] as string) : null);

  return (
    <Screen>
      <Stack.Screen options={headerOptions} />
      <Gallery paths={l.photos} />
      <Text variant="title">{l.title}</Text>
      <Text variant="subtitle" style={{ color: colors.primary }}>{price(l)}</Text>
      <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
        <Badge label={t(`catalog.types.${l.type}`)} tone="success" />
        {l.condition ? <Badge label={t(`catalog.condition.${l.condition}`)} tone="success" /> : null}
        {soldOut ? <Badge label={t("catalog.soldOut")} tone="warning" /> : null}
        {isAvailableToday(l) && !soldOut ? <Badge label={t("catalog.today")} tone="success" /> : null}
        {!isAvailable(l) && !soldOut ? <Badge label={t(`catalog.status.${l.status}`)} tone="warning" /> : null}
        {attrs.made_to_order ? <Badge label={t("catalog.madeToOrder")} tone="warning" /> : null}
      </View>
      {l.description ? <Text>{l.description}</Text> : null}
      {str("ingredients") ? (
        <Card>
          <Text variant="subtitle">{t("catalog.ingredients")}</Text>
          <Text>{str("ingredients")}</Text>
          {str("allergens") ? <><Text variant="subtitle">{t("catalog.allergens")}</Text><Text>{str("allergens")}</Text></> : null}
          <Text variant="caption" secondary>{t("catalog.foodNotice")}</Text>
        </Card>
      ) : null}
      {str("modality") || str("schedule") ? <Card>{str("modality") ? <Text>{str("modality")}</Text> : null}{str("schedule") ? <Text secondary>{str("schedule")}</Text> : null}</Card> : null}
      {str("exchange_for") ? <Card><Text secondary>{t("listingForm.exchangeFor")}</Text><Text>{str("exchange_for")}</Text></Card> : null}
      <Text secondary>{t("catalog.by", { name: l.authorName || t("catalog.neighbor") })}</Text>
      {l.expires_at ? <Text variant="caption" secondary>{t("catalog.expiresOn", { date: new Date(l.expires_at).toLocaleDateString("es-CL") })}</Text> : null}
      {mine ? (
        <Button label={t("mine.edit")} onPress={() => router.push({ pathname: "/listing/edit", params: { id: l.id } })} />
      ) : (
        <Text secondary style={{ textAlign: "center" }}>{t("catalog.contactSoon")}</Text>
      )}
    </Screen>
  );
}
