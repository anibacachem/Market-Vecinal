import { NativeTabs } from "expo-router/native-tabs";
import { router, useSegments } from "expo-router";
import { Platform, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PressableScale } from "@/design-system/components";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/design-system/theme";
import { useInbox } from "@/features/chat/hooks";

/** Barra de pestañas NATIVA del sistema (UITabBarController): material de vidrio, SF Symbols y comportamiento de iOS. */
export default function AppTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data: inbox = [] } = useInbox();
  const unread = inbox.reduce((n, c) => n + c.unread, 0);
  const segments = useSegments() as string[];
  const onSearch = segments.includes("(search)");
  return (
    <View style={{ flex: 1 }}>
    <NativeTabs
      tintColor={colors.primary}
      {...(Platform.OS === "android"
        ? { backgroundColor: colors.background, iconColor: colors.textSecondary, indicatorColor: colors.primarySoft, labelStyle: { color: colors.textPrimary }, labelVisibilityMode: "labeled" as const }
        : {})}
    >
      <NativeTabs.Trigger name="(explore)">
        <NativeTabs.Trigger.Icon sf={{ default: "safari", selected: "safari.fill" }} md="explore" />
        <NativeTabs.Trigger.Label>{t("tabs.explore")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(favorites)">
        <NativeTabs.Trigger.Icon sf={{ default: "heart", selected: "heart.fill" }} md="favorite" />
        <NativeTabs.Trigger.Label>{t("tabs.favorites")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(publish)">
        <NativeTabs.Trigger.Icon sf={{ default: "plus.circle", selected: "plus.circle.fill" }} md="add_circle" />
        <NativeTabs.Trigger.Label>{t("tabs.publish")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(messages)">
        <NativeTabs.Trigger.Icon sf={{ default: "bubble.left", selected: "bubble.left.fill" }} md="chat_bubble" />
        <NativeTabs.Trigger.Label>{t("tabs.messages")}</NativeTabs.Trigger.Label>
        {unread > 0 ? <NativeTabs.Trigger.Badge>{String(unread)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(profile)">
        <NativeTabs.Trigger.Icon sf={{ default: "person", selected: "person.fill" }} md="person" />
        <NativeTabs.Trigger.Label>{t("tabs.profile")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {Platform.OS === "ios" ? (
        <NativeTabs.Trigger name="(search)" role="search">
          <NativeTabs.Trigger.Label>{t("tabs.search")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ) : (
        <NativeTabs.Trigger name="(search)" hidden />
      )}
    </NativeTabs>
    {Platform.OS === "android" && !onSearch ? (
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t("tabs.search")}
        onPress={() => router.navigate("/(app)/(search)")}
        style={{ position: "absolute", right: 20, bottom: 104, width: 58, height: 58, borderRadius: 29, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", elevation: 6, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}
      >
        <Ionicons name="search" size={26} color={colors.onPrimary} />
      </PressableScale>
    ) : null}
    </View>
  );
}
