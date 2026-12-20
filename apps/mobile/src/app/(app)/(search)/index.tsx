import { Stack, router } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList } from "react-native";
import { EmptyState } from "@/design-system/components";
import { centered, GRID_MAX, useLayout } from "@/design-system/layout";
import { useTheme } from "@/design-system/theme";
import { ListingGridCard } from "@/features/catalog/components";
import { useDebounced, useFeed } from "@/features/catalog/hooks";

/** Pestaña de búsqueda de sistema (iOS 26+): la barra de búsqueda es la nativa de la cabecera. */
export default function SearchScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { columns, gap } = useLayout();
  const [text, setText] = useState("");
  const query = useDebounced(text.trim());
  const feed = useFeed({ query, categoryId: null, availableToday: false });
  const items = query ? (feed.data?.pages.flatMap((p) => p.items) ?? []) : [];
  const options = useMemo(
    () => ({
      headerSearchBarOptions: {
        placeholder: t("catalog.searchPlaceholder"),
        autoCapitalize: "none" as const,
        onChangeText: (e: { nativeEvent: { text: string } }) => setText(e.nativeEvent.text),
        onCancelButtonPress: () => setText(""),
      },
    }),
    [t],
  );
  return (
    <>
      <Stack.Screen options={options} />
      <FlatList
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl * 3, gap: spacing.lg, flexGrow: 1, ...centered(GRID_MAX) }}
        key={columns}
        columnWrapperStyle={{ gap }}
        numColumns={columns}
        data={items}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => <ListingGridCard listing={item} onPress={() => router.push({ pathname: "/listing/[id]", params: { id: item.id } })} />}
        ListEmptyComponent={
          !query ? <EmptyState title={t("catalog.searchHintTitle")} body={t("catalog.searchHintBody")} /> :
          feed.isLoading ? <ActivityIndicator /> :
          <EmptyState title={t("catalog.noResultsFor", { query })} body={t("catalog.emptySearchBody")} />
        }
      />
    </>
  );
}
