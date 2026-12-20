import { Stack, router } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, View } from "react-native";
import { Button, Chip, ChipRow, EmptyState, Text } from "@/design-system/components";
import { centered, GRID_MAX, useLayout } from "@/design-system/layout";
import { useTheme } from "@/design-system/theme";
import { hasToolbarSearch } from "@/components/nativeSearch";
import { useSearch } from "@/stores/search";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { NoticeBanner } from "@/features/notices/NoticeBanner";
import { CategoryRail, ListingGridCard } from "@/features/catalog/components";
import { useCategories, useDebounced, useFeed } from "@/features/catalog/hooks";
import { useActiveMembership } from "@/features/communities/useActiveMembership";

export default function ExploreScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { columns, gap } = useLayout();
  const { membership, isLoading: loadingMembership } = useActiveMembership();
  const text = useSearch((st) => st.text);
  const setText = useSearch((st) => st.setText);
  const query = useDebounced(text.trim());
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [today, setToday] = useState(false);
  const { data: categories = [] } = useCategories();
  const feed = useFeed({ query, categoryId, availableToday: today });
  const pull = usePullToRefresh(feed.refetch);
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const filtering = query !== "" || categoryId !== null || today;

  const communityName = membership?.community?.name;
  // Buscador nativo en la cabecera (iOS < 26 y Android). En iOS 26+ la búsqueda es la pestaña de sistema.
  const titleOptions = useMemo(
    () => ({
      title: communityName ?? t("tabs.explore"),
      ...(hasToolbarSearch ? {} : {
        headerSearchBarOptions: {
          placeholder: t("catalog.searchPlaceholder"),
          autoCapitalize: "none" as const,
          hideWhenScrolling: false,
          onChangeText: (e: { nativeEvent: { text: string } }) => setText(e.nativeEvent.text),
          onCancelButtonPress: () => setText(""),
          onClose: () => setText(""),
        },
      }),
    }),
    [communityName, t, setText],
  );

  if (loadingMembership) return <View style={{ flex: 1, justifyContent: "center", backgroundColor: colors.background }}><ActivityIndicator /></View>;

  if (!membership?.community) {
    return (
      <View style={{ flex: 1, padding: spacing.lg, backgroundColor: colors.background, justifyContent: "center" }}>
        <EmptyState title={t("communities.empty")} body={t("join.subtitle")}>
          <Button label={t("communities.emptyCta")} onPress={() => router.push("/join")} />
        </EmptyState>
      </View>
    );
  }

  return (
    <>
    <Stack.Screen options={titleOptions} />
    {hasToolbarSearch ? (
      <>
        <Stack.SearchBar
          placement="integratedButton"
          placeholder={t("catalog.searchPlaceholder")}
          autoCapitalize="none"
          onChangeText={(e) => setText(e.nativeEvent.text)}
          onCancelButtonPress={() => setText("")}
        />
        <Stack.Toolbar placement="bottom">
          <Stack.Toolbar.Spacer />
          <Stack.Toolbar.SearchBarSlot separateBackground />
        </Stack.Toolbar>
      </>
    ) : null}
    <FlatList
      style={{ backgroundColor: colors.background, opacity: feed.isPlaceholderData ? 0.5 : 1 }}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl * 3, gap: spacing.lg, flexGrow: 1, ...centered(GRID_MAX) }}
      key={columns}
      columnWrapperStyle={{ gap }}
      numColumns={columns}
      data={feed.isError ? [] : items}
      contentInsetAdjustmentBehavior="automatic"
      keyExtractor={(l) => l.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onEndReachedThreshold={0.5}
      onEndReached={() => { if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage(); }}
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
      ListHeaderComponent={
        <View style={{ gap: spacing.sm, paddingBottom: spacing.sm }}>
          <NoticeBanner />
          {query ? <Text variant="headline" accessibilityRole="header">{t("catalog.resultsFor", { query })}</Text> : null}
          <CategoryRail categories={categories} selectedId={categoryId} onSelect={setCategoryId} allLabel={t("catalog.allCategories")} />
          <ChipRow>
            <Chip label={t("catalog.today")} selected={today} onPress={() => setToday((v) => !v)} />
            <Chip label={t("wanted.title")} selected={false} onPress={() => router.push("/wanted")} />
          </ChipRow>
        </View>
      }
      renderItem={({ item }) => <ListingGridCard listing={item} onPress={() => router.push({ pathname: "/listing/[id]", params: { id: item.id } })} />}
      ListEmptyComponent={
        feed.isLoading ? <ActivityIndicator /> :
        feed.isError ? <EmptyState title={t("catalog.loadError")} body=""><Button label={t("common.retry")} onPress={() => void feed.refetch()} /></EmptyState> :
        <EmptyState title={query ? t("catalog.noResultsFor", { query }) : filtering ? t("catalog.emptySearchTitle") : t("catalog.emptyFeedTitle")} body={filtering ? t("catalog.emptySearchBody") : t("catalog.emptyFeedBody")}>
          {!filtering ? <Button label={t("mine.create")} onPress={() => router.push("/listing/edit")} /> : null}
        </EmptyState>
      }
      ListFooterComponent={feed.isFetchingNextPage ? <ActivityIndicator /> : undefined}
    />
    </>
  );
}
