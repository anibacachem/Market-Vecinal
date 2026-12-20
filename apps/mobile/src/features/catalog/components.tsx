import { Ionicons } from "@expo/vector-icons";
import { Icon } from "@/design-system/Icon";
import { formatMoney, isAvailableToday } from "@nuva/domain";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { useLayout } from "@/design-system/layout";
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

export function FavoriteButton({ listing, overlay }: { listing: Pick<ListingWithMedia, "id" | "community_id" | "title">; overlay?: boolean }) {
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
      {overlay ? (
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center" }}>
          <Icon name={on ? "heart" : "heart-outline"} size={20} color={on ? colors.primary : "#3D3A57"} />
        </View>
      ) : (
        <Icon name={on ? "heart" : "heart-outline"} size={25} color={on ? colors.primary : colors.textSecondary} />
      )}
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
        ...(isDark ? {} : { shadowColor: "#1D1B2E", shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 }),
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

/** Tarjeta de grilla (estilo Marketplace): foto cuadrada, precio destacado y favorito sobre la foto. */
export function ListingGridCard({ listing, onPress }: { listing: ListingWithMedia; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors, radii, spacing } = useTheme();
  const { cardWidth: size } = useLayout();
  const price = usePriceLabel();
  const soldOut = listing.status === "out_of_stock" || (listing.stock !== null && listing.stock <= 0);
  const today = isAvailableToday(listing);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${price(listing)}`}
      onPress={onPress}
      scaleTo={0.97}
      style={{ width: size, gap: spacing.sm }}
    >
      <View>
        <ListingPhoto path={listing.photos[0]} height={size} />
        <View style={{ position: "absolute", top: 2, right: 2 }}><FavoriteButton listing={listing} overlay /></View>
        {soldOut || today ? (
          <View style={{ position: "absolute", left: spacing.sm, bottom: spacing.sm }}>
            <Badge label={soldOut ? t("catalog.soldOut") : t("catalog.today")} tone={soldOut ? "warning" : "success"} />
          </View>
        ) : null}
      </View>
      <View style={{ gap: 2, paddingHorizontal: 2 }}>
        <Text variant="headline" style={{ color: colors.textPrimary }}>{price(listing)}</Text>
        <Text variant="subhead" numberOfLines={2}>{listing.title}</Text>
        <Text variant="caption" secondary numberOfLines={1}>{listing.authorName || t("catalog.neighbor")}</Text>
      </View>
    </PressableScale>
  );
}

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  "comida-preparada": "restaurant", panaderia: "cafe", "alimentos-y-bebidas": "basket", ropa: "shirt", hogar: "home",
  tecnologia: "phone-portrait", mascotas: "paw", plantas: "leaf", regalos: "gift", intercambios: "swap-horizontal",
  reparaciones: "construct", clases: "school", otros: "ellipsis-horizontal",
};

/** Carrusel de categorías redondas (estilo Uber Eats). */
export function CategoryRail({ categories, selectedId, onSelect, allLabel }: {
  categories: { id: string; slug: string; name: string }[]; selectedId: string | null; onSelect: (id: string | null) => void; allLabel: string;
}) {
  const { colors, spacing } = useTheme();
  const { isTablet } = useLayout();
  const dot = isTablet ? 76 : 62;
  const items = [{ id: "", slug: "all", name: allLabel }, ...categories];
  return (
    <ScrollView horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.xs, paddingRight: spacing.lg }}>
      {items.map((c) => {
        const on = (c.id === "" && selectedId === null) || c.id === selectedId;
        return (
          <PressableScale
            key={c.id || "all"}
            accessibilityRole="button"
            accessibilityLabel={c.name}
            accessibilityState={{ selected: on }}
            haptic="light"
            scaleTo={0.92}
            onPress={() => onSelect(c.id === "" ? null : on ? null : c.id)}
            style={{ width: dot + 10, alignItems: "center", gap: 6 }}
          >
            <View style={{ width: dot, height: dot, borderRadius: dot / 2, alignItems: "center", justifyContent: "center", backgroundColor: on ? colors.primary : colors.primarySoft }}>
              <Icon name={c.id === "" ? "apps" : (CATEGORY_ICONS[c.slug] ?? "pricetag")} size={isTablet ? 32 : 26} color={on ? colors.onPrimary : colors.primary} />
            </View>
            <Text variant="caption" numberOfLines={2} style={{ textAlign: "center", color: on ? colors.primary : colors.textPrimary, fontWeight: on ? "700" : "500" }}>{c.name}</Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

/** Versión reducida de los filtros: círculos pequeños sin texto + chips. Queda fija arriba al desplazarse. */
export function CompactFilters({ categories, selectedId, onSelect, allLabel, chips }: {
  categories: { id: string; slug: string; name: string }[]; selectedId: string | null; onSelect: (id: string | null) => void; allLabel: string;
  chips: { label: string; selected: boolean; onPress: () => void }[];
}) {
  const { colors, spacing } = useTheme();
  const items = [{ id: "", slug: "all", name: allLabel }, ...categories];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, alignItems: "center" }}>
      {items.map((c) => {
        const on = (c.id === "" && selectedId === null) || c.id === selectedId;
        return (
          <PressableScale key={c.id || "all"} accessibilityRole="button" accessibilityLabel={c.name} accessibilityState={{ selected: on }} haptic="light" scaleTo={0.9}
            onPress={() => onSelect(c.id === "" ? null : on ? null : c.id)}
            style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: on ? colors.primary : colors.primarySoft }}>
            <Icon name={c.id === "" ? "apps" : (CATEGORY_ICONS[c.slug] ?? "pricetag")} size={20} color={on ? colors.onPrimary : colors.primary} />
          </PressableScale>
        );
      })}
      {chips.map((c) => (
        <PressableScale key={c.label} accessibilityRole="button" accessibilityState={{ selected: c.selected }} accessibilityLabel={c.label} onPress={c.onPress}
          style={{ height: 40, paddingHorizontal: spacing.md, borderRadius: 20, justifyContent: "center", borderWidth: 1, borderColor: colors.primary, backgroundColor: c.selected ? colors.primarySoft : "transparent" }}>
          <Text variant="subhead" style={{ color: colors.primary, fontWeight: "600" }}>{c.label}</Text>
        </PressableScale>
      ))}
    </ScrollView>
  );
}
