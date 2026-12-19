import { Ionicons } from "@expo/vector-icons";
import { formatMoney, isAvailableToday } from "@nuva/domain";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Badge, PressableScale, Text } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useFavoriteIds, useSignedUrls, useToggleFavorite } from "./hooks";
import type { ListingWithMedia } from "./repository";

export function usePriceLabel() {
  const { t } = useTranslation();
  return (l: Pick<ListingWithMedia, "pricing" | "price_amount" | "currency">): string => {
    if (l.pricing === "free") return t("catalog.free");
    if (l.pricing === "quote") return t("catalog.quote");
    if (l.price_amount === null) return t("catalog.negotiable");
    return formatMoney(l.price_amount, l.currency.trim());
  };
}

export function ListingPhoto({ path, height = 160 }: { path?: string; height?: number }) {
  const { colors, radii } = useTheme();
  const { data } = useSignedUrls(path ? [path] : []);
  const uri = path ? data?.[path] : undefined;
  return (
    <View style={{ height, borderRadius: radii.lg, backgroundColor: colors.surfaceMuted, overflow: "hidden" }}>
      {uri ? <Image source={{ uri }} style={{ flex: 1 }} contentFit="cover" transition={150} accessibilityIgnoresInvertColors /> : null}
    </View>
  );
}

export function FavoriteButton({ listing }: { listing: Pick<ListingWithMedia, "id" | "community_id" | "title"> }) {
  const { colors } = useTheme();
  const { data: ids = [] } = useFavoriteIds();
  const toggle = useToggleFavorite();
  const on = ids.includes(listing.id);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${on ? "Quitar de" : "Guardar en"} favoritos: ${listing.title}`}
      accessibilityState={{ selected: on }}
      haptic="light"
      scaleTo={0.85}
      onPress={() => toggle.mutate({ listingId: listing.id, communityId: listing.community_id, on: !on })}
      style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
    >
      <Ionicons name={on ? "heart" : "heart-outline"} size={25} color={on ? colors.primary : colors.textSecondary} />
    </PressableScale>
  );
}

export function ListingCard({ listing, onPress }: { listing: ListingWithMedia; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors, radii, spacing, isDark } = useTheme();
  const price = usePriceLabel();
  const soldOut = listing.status === "out_of_stock" || (listing.stock !== null && listing.stock <= 0);
  const today = isAvailableToday(listing);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${price(listing)}`}
      onPress={onPress}
      scaleTo={0.98}
      style={{
        backgroundColor: colors.surface, borderRadius: radii.xl, padding: spacing.sm, gap: spacing.sm,
        ...(isDark ? {} : { shadowColor: "#3B2A1D", shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 }),
      }}
    >
      <ListingPhoto path={listing.photos[0]} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <View style={{ flex: 1, gap: 2, paddingLeft: spacing.sm }}>
          <Text variant="headline" numberOfLines={2}>{listing.title}</Text>
          <Text variant="callout" style={{ color: colors.primary, fontWeight: "700" }}>{price(listing)}</Text>
          <Text variant="caption" secondary>{t("catalog.by", { name: listing.authorName || t("catalog.neighbor") })}</Text>
        </View>
        <FavoriteButton listing={listing} />
      </View>
      <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
        {soldOut ? <Badge label={t("catalog.soldOut")} tone="warning" /> : null}
        {today && !soldOut ? <Badge label={t("catalog.today")} tone="success" /> : null}
      </View>
    </PressableScale>
  );
}
