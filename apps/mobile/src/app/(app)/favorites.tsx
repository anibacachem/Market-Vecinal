import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList } from "react-native";
import { Button, EmptyState, Text } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { ListingCard } from "@/features/catalog/components";
import { useFavoriteListings } from "@/features/catalog/hooks";

export default function FavoritesScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { data = [], isLoading, isError, refetch } = useFavoriteListings();
  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl * 3, gap: spacing.lg, flexGrow: 1 }}
      ListHeaderComponent={<Text variant="largeTitle" accessibilityRole="header">{t("tabs.favorites")}</Text>}
      data={data}
      contentInsetAdjustmentBehavior="automatic"
      keyExtractor={(l) => l.id}
      renderItem={({ item }) => <ListingCard listing={item} onPress={() => router.push({ pathname: "/listing/[id]", params: { id: item.id } })} />}
      ListEmptyComponent={
        isLoading ? <ActivityIndicator /> :
        isError ? <EmptyState title={t("catalog.loadError")} body=""><Button label={t("common.retry")} onPress={() => void refetch()} /></EmptyState> :
        <EmptyState title={t("favorites.empty")} body={t("favorites.emptyBody")} />
      }
    />
  );
}
