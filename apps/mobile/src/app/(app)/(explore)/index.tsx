import { Stack, router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Animated, FlatList, LayoutAnimation, Platform, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Chip, ChipRow, CrystalBackground, EmptyState, Text } from "@/design-system/components";
import { centered, GRID_MAX, useLayout } from "@/design-system/layout";
import { useTheme } from "@/design-system/theme";
import { hasHeaderSearch } from "@/components/nativeSearch";
import { useSearch } from "@/stores/search";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { NoticeBanner } from "@/features/notices/NoticeBanner";
import { CategoryRail, CompactFilters, ListingGridCard, MoreFiltersPopover } from "@/features/catalog/components";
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
  // Filtros reducidos fijos: aparecen (fundido + deslizamiento suave) al pasar la barra grande y se quedan visibles.
  const insets = useSafeAreaInsets();
  const { reduceMotion } = useTheme();
  const [compact, setCompact] = useState(false);
  const compactRef = useRef(false);
  const [more, setMore] = useState(false);
  const barTop = Platform.OS === "ios" ? insets.top + (parseFloat(String(Platform.Version)) >= 26 ? 54 : 44) : 0;
  const headerH = useRef(150);
  const base = useRef<number | null>(null); // posición de reposo (en iOS es negativa por la cabecera grande)
  const list = useRef<FlatList>(null);
  const anim = useRef(new Animated.Value(0)).current;
  const hdr = useRef(new Animated.Value(0)).current; // cristal bajo la cabecera nativa (mismo material que la barra reducida)
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    Animated.timing(hdr, { toValue: scrolled ? 1 : 0, duration: reduceMotion ? 0 : 180, useNativeDriver: true }).start();
  }, [scrolled, hdr, reduceMotion]);
  useEffect(() => {
    Animated.timing(anim, { toValue: compact ? 1 : 0, duration: reduceMotion ? 0 : 220, useNativeDriver: true }).start();
  }, [compact, anim, reduceMotion]);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const off = e.nativeEvent.contentOffset.y;
    if (base.current === null || off < base.current) base.current = off;
    const past = off - base.current > headerH.current - 8;
    if (past !== compactRef.current) { compactRef.current = past; if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setCompact(past); }
    const moved = off - base.current > 4;
    setScrolled((prev) => (prev === moved ? prev : moved));
  };
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const filtering = query !== "" || categoryId !== null || today;

  const communityName = membership?.community?.name;
  // Buscador nativo en la cabecera (iOS < 26 y Android). En iOS 26+ la búsqueda es la pestaña de sistema.
  const titleOptions = useMemo(
    () => ({
      title: communityName ?? t("tabs.explore"),
      // iOS: la cabecera queda sin material propio; el cristal lo dibujamos nosotros para que cabecera y barra sean un solo bloque.
      ...(Platform.OS === "ios" ? { headerBlurEffect: "none" as const } : {}),
      ...(!hasHeaderSearch ? {} : {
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
    <FlatList
      ref={list}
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
      onScroll={onScroll}
      scrollEventThrottle={16}
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
      ListHeaderComponent={
        <View style={{ gap: spacing.sm, paddingBottom: spacing.sm }} onLayout={(e) => { headerH.current = e.nativeEvent.layout.height; }}>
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
    <Animated.View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: 0, height: barTop + (compact ? 56 : 0), overflow: "hidden", opacity: Platform.OS === "ios" ? hdr : anim }}>
      {/* Una sola superficie de cristal que cubre cabecera y barra reducida */}
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}><CrystalBackground /></View>
      <Animated.View pointerEvents={compact ? "auto" : "none"} style={{ position: "absolute", left: 0, right: 0, top: barTop, opacity: Platform.OS === "ios" ? anim : 1 }}>
        <CompactFilters
          categories={categories} selectedId={categoryId} onSelect={setCategoryId} allLabel={t("catalog.allCategories")}
          moreLabel={t("catalog.allFilters")} onMore={() => setMore(true)} />
      </Animated.View>
    </Animated.View>
    <MoreFiltersPopover
      visible={more} top={barTop + 60} onClose={() => setMore(false)}
      categories={categories.slice(4)} selectedId={categoryId} onSelect={(id) => { setCategoryId(id); setMore(false); }}
      chips={[
        { label: t("catalog.today"), icon: "time-outline", selected: today, onPress: () => { setToday((v) => !v); setMore(false); } },
        { label: t("wanted.title"), icon: "chatbubble-outline", selected: false, onPress: () => { setMore(false); router.push("/wanted"); } },
      ]} />
    </>
  );
}
