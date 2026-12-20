import { router, Stack } from "expo-router";
import { headerBlur } from "@/design-system/headerBlur";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Platform, View } from "react-native";
import { Badge, Button, EmptyState, IconButton, PressableScale, Screen, Text } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useSession } from "@/features/auth/SessionProvider";
import { useWantedList } from "@/features/wanted/hooks";

export default function WantedListScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { session } = useSession();
  const { data = [], isLoading, isError, refetch } = useWantedList();
  const headerOptions = useMemo(
    () => ({
      headerShown: true, title: t("wanted.title"), headerBackButtonDisplayMode: "minimal" as const,
      headerTransparent: Platform.OS === "ios", ...headerBlur, headerShadowVisible: false, headerLargeTitle: Platform.OS === "ios", headerLargeTitleShadowVisible: false, headerLargeStyle: { backgroundColor: "transparent" },
      headerRight: () => <IconButton name="add-circle" label={t("wanted.create")} onPress={() => router.push("/wanted/new")} />,
    }),
    [t],
  );
  return (
    <Screen>
      <Stack.Screen options={headerOptions} />
      <Text secondary>{t("wanted.subtitle")}</Text>
      {isLoading ? <ActivityIndicator /> : null}
      {isError ? <Button label={t("common.retry")} variant="ghost" onPress={() => void refetch()} /> : null}
      {!isLoading && !isError && data.length === 0 ? (
        <EmptyState title={t("wanted.empty")} body={t("wanted.emptyBody")}><Button label={t("wanted.create")} onPress={() => router.push("/wanted/new")} /></EmptyState>
      ) : null}
      {data.map((p) => (
        <PressableScale key={p.id} accessibilityRole="button" accessibilityLabel={p.title} scaleTo={0.98}
          onPress={() => router.push({ pathname: "/wanted/[id]", params: { id: p.id } })}
          style={{ gap: spacing.xs, padding: spacing.md, borderRadius: 18, backgroundColor: colors.surface }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm }}>
            <Text variant="headline" style={{ flex: 1 }}>{p.title}</Text>
            {p.author_id === session?.user.id ? <Badge label={t("wanted.mine")} tone="info" /> : null}
          </View>
          {p.description ? <Text variant="subhead" secondary numberOfLines={2}>{p.description}</Text> : null}
          <Text variant="caption" secondary>
            {p.authorName || t("catalog.neighbor")} · {new Date(p.created_at).toLocaleDateString("es-CL", { day: "numeric", month: "short" })}
          </Text>
        </PressableScale>
      ))}
    </Screen>
  );
}
