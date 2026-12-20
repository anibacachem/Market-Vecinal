import { router, Stack, useLocalSearchParams } from "expo-router";
import { headerBlur } from "@/design-system/headerBlur";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Platform, View } from "react-native";
import { Avatar, Card, EmptyState, Screen, Text } from "@/design-system/components";
import { useLayout } from "@/design-system/layout";
import { useTheme } from "@/design-system/theme";
import { ListingGridCard } from "@/features/catalog/components";
import { useListingsByAuthor } from "@/features/catalog/hooks";
import { useSellerProfile } from "@/features/seller/hooks";

const stars = (n: number) => "★".repeat(Math.round(n)) + "☆".repeat(5 - Math.round(n));

export default function SellerProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { spacing, colors } = useTheme();
  const { gap } = useLayout();
  const { name, rating, reviews } = useSellerProfile(id);
  const listings = useListingsByAuthor(id);
  const headerOptions = useMemo(() => ({ headerShown: true, title: "", headerBackButtonDisplayMode: "minimal" as const, headerTransparent: Platform.OS === "ios", ...headerBlur, headerShadowVisible: false }), []);
  const display = name.data || t("catalog.neighbor");
  const r = rating.data;

  return (
    <Screen>
      <Stack.Screen options={headerOptions} />
      {name.isLoading ? <ActivityIndicator /> : null}
      <View style={{ alignItems: "center", gap: spacing.sm }}>
        <Avatar name={display} size={84} />
        <Text variant="title" accessibilityRole="header">{display}</Text>
        {r && r.total > 0 ? (
          <Text variant="subhead" secondary>{t("rating.summary", { avg: Number(r.average).toFixed(1), count: r.total })} · {t("rating.sales", { count: r.completed_sales })}</Text>
        ) : (
          <Text variant="subhead" secondary>{t("rating.none")}</Text>
        )}
      </View>

      <Text variant="headline">{t("seller.listings")}</Text>
      {listings.isLoading ? <ActivityIndicator /> : null}
      {!listings.isLoading && (listings.data?.length ?? 0) === 0 ? <Text secondary>{t("seller.noListings")}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
        {(listings.data ?? []).map((l) => (
          <ListingGridCard key={l.id} listing={l} onPress={() => router.push({ pathname: "/listing/[id]", params: { id: l.id } })} />
        ))}
      </View>

      <Text variant="headline">{t("seller.reviews")}</Text>
      {reviews.isLoading ? <ActivityIndicator /> : null}
      {!reviews.isLoading && (reviews.data?.length ?? 0) === 0 ? <EmptyState title={t("seller.noReviews")} body="" /> : null}
      {(reviews.data ?? []).map((rv, i) => (
        <Card key={i}>
          <Text variant="headline" accessibilityLabel={t("seller.scoreLabel", { score: rv.score })} style={{ color: colors.primary }}>{stars(rv.score)}</Text>
          {rv.comment ? <Text variant="body">{rv.comment}</Text> : null}
          <Text variant="caption" secondary>{new Date(rv.created_at).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" })}</Text>
        </Card>
      ))}
    </Screen>
  );
}
