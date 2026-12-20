import { Stack, router } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Platform, View } from "react-native";
import { EmptyState, TextField } from "@/design-system/components";
import { centered, GRID_MAX, useLayout } from "@/design-system/layout";
import { useTheme } from "@/design-system/theme";
import { ListingGridCard } from "@/features/catalog/components";
import { useDebounced, useFeed } from "@/features/catalog/hooks";

/** Búsqueda en la comunidad. iOS: barra de búsqueda nativa de la cabecera. Android: campo dentro de la pantalla. */
export default function SearchScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { columns, gap } = useLayout();
  const [text, setText] = useState("");
  const query = useDebounced(text);
  const feed = useFeed({ query, categoryId: null, availableToday: false });
  const items = query ? (feed.data?.pages.flatMap((p) => p.items) ?? []) : [];

  const headerOptions = useMemo(
    () =>
      Platform.OS === "ios"
        ? {
            title: t("tabs.search"),
            headerSearchBarOptions: {
              placeholder: t("catalog.searchPlaceholder"),
              hideWhenScrolling: false,
              autoCapitalize: "none" as const,
              onChangeText: (e: { nativeEvent: { text: string } }) => setText(e.nativeEvent.text),
              onCancelButtonPress: () => setText(""),
            },
          }
        : {},
    [t],
  );

  return (
    <>
      <Stack.Screen options={headerOptions} />
      <FlatList
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl * 3, gap: spacing.lg, flexGrow: 1, ...centered(GRID_MAX) }}
        key={columns}
        numColumns={columns}
        columnWrapperStyle={{ gap }}
        data={items}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={(l) => l.id}
        onEndReachedThreshold={0.5}
        onEndReached={() => { if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage(); }}
        ListHeaderComponent={
          Platform.OS === "android" ? (
            <View style={{ paddingBottom: spacing.sm }}>
              <TextField label={t("tabs.search")} value={text} onChangeText={setText} placeholder={t("catalog.searchPlaceholder")} autoFocus autoCapitalize="none" returnKeyType="search" />
            </View>
          ) : undefined
        }
        renderItem={({ item }) => <ListingGridCard listing={item} onPress={() => router.push({ pathname: "/listing/[id]", params: { id: item.id } })} />}
        ListEmptyComponent={
          query && feed.isLoading ? <ActivityIndicator /> : (
            <EmptyState title={query ? t("catalog.emptySearchTitle") : t("search.hintTitle")} body={query ? t("catalog.emptySearchBody") : t("search.hintBody")} />
          )
        }
      />
    </>
  );
}
