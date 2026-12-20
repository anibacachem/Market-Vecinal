import { router } from "expo-router";
import { useFreshOnReturn } from "@/hooks/useFreshOnReturn";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, View } from "react-native";
import { Avatar, Badge, Button, EmptyState, PressableScale, Text } from "@/design-system/components";
import { centered } from "@/design-system/layout";
import { useTheme } from "@/design-system/theme";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useInbox } from "@/features/chat/hooks";

function timeLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("es-CL", { day: "numeric", month: "short" });
}

export default function MessagesScreen() {
  const fresh = useFreshOnReturn();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { data = [], isLoading, isError, refetch, } = useInbox();
  const pull = usePullToRefresh(refetch);
  return (
    <FlatList
      key={fresh}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl * 3, gap: spacing.sm, flexGrow: 1, ...centered() }}
      contentInsetAdjustmentBehavior="automatic"
      data={data}
      keyExtractor={(c) => c.id}
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
      renderItem={({ item }) => {
        const preview = item.last_kind === "system" ? t(`chat.system.${item.last_body}`, { defaultValue: "" }) : (item.last_body ?? "");
        return (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`${item.counterpart_name}, ${item.listing_title}. ${preview}`}
            onPress={() => router.push({ pathname: "/chat/[id]", params: { id: item.id } })}
            scaleTo={0.98}
            style={{ flexDirection: "row", gap: spacing.md, padding: spacing.md, borderRadius: 20, backgroundColor: colors.surface, alignItems: "center" }}
          >
            <Avatar name={item.counterpart_name} size={48} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm }}>
                <Text variant="headline" numberOfLines={1} style={{ flex: 1 }}>{item.counterpart_name || t("catalog.neighbor")}</Text>
                <Text variant="footnote" secondary>{timeLabel(item.last_message_at)}</Text>
              </View>
              <Text variant="subhead" secondary numberOfLines={1}>{item.listing_title}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <Text variant="subhead" numberOfLines={1} style={{ flex: 1, fontWeight: item.unread > 0 ? "600" : "400" }}>{preview}</Text>
                {item.unread > 0 ? (
                  <View accessibilityLabel={`${item.unread}`} style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
                    <Text variant="caption" style={{ color: colors.onPrimary, fontWeight: "700" }}>{item.unread}</Text>
                  </View>
                ) : null}
              </View>
              {item.open_order_status ? <Badge label={t(`orders.status.${item.open_order_status}`)} tone="info" /> : null}
            </View>
          </PressableScale>
        );
      }}
      ListEmptyComponent={
        isLoading ? <ActivityIndicator /> :
        isError ? <EmptyState title={t("catalog.loadError")} body=""><Button label={t("common.retry")} onPress={() => void refetch()} /></EmptyState> :
        <EmptyState title={t("chat.inboxEmptyTitle")} body={t("chat.inboxEmptyBody")} />
      }
    />
  );
}
