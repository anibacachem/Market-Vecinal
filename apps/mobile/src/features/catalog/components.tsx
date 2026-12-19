import { Ionicons } from "@expo/vector-icons";
import { formatMoney, isAvailableToday } from "@nuva/domain";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { Badge, Text } from "@/design-system/components";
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
    <View style={{ height, borderRadius: radii.md, backgroundColor: colors.surfaceMuted, overflow: "hidden" }}>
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${on ? "Quitar de" : "Guardar en"} favoritos: ${listing.title}`}
      accessibilityState={{ selected: on }}
      hitSlop={8}
      onPress={() => toggle.mutate({ listingId: listing.id, communityId: listing.community_id, on: !on })}
      style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
    >
      <Ionicons name={on ? "heart" : "heart-outline"} size={24} color={on ? colors.primary : colors.textSecondary} />
    </Pressable>
  );
}

export function ListingCard({ listing, onPress }: { listing: ListingWithMedia; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors, radii, spacing } = useTheme();
  const price = usePriceLabel();
  const soldOut = listing.status === "out_of_stock" || (listing.stock !== null && listing.stock <= 0);
  const today = isAvailableToday(listing);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${price(listing)}`}
      onPress={onPress}
      style={{ backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.sm }}
    >
      <ListingPhoto path={listing.photos[0]} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="subtitle" numberOfLines={2}>{listing.title}</Text>
          <Text style={{ color: colors.primary, fontWeight: "700" }}>{price(listing)}</Text>
          <Text variant="caption" secondary>{t("catalog.by", { name: listing.authorName || t("catalog.neighbor") })}</Text>
        </View>
        <FavoriteButton listing={listing} />
      </View>
      <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
        {soldOut ? <Badge label={t("catalog.soldOut")} tone="warning" /> : null}
        {today && !soldOut ? <Badge label={t("catalog.today")} tone="success" /> : null}
      </View>
    </Pressable>
  );
}
