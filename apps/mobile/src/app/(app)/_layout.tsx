import { NativeTabs } from "expo-router/native-tabs";
import { Platform, View } from "react-native";
import { hasSearchTab } from "@/components/nativeSearch";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/design-system/theme";
import { useInbox } from "@/features/chat/hooks";

/** Barra de pestañas NATIVA del sistema (UITabBarController): material de vidrio, SF Symbols y comportamiento de iOS. */
export default function AppTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data: inbox = [] } = useInbox();
  const unread = inbox.reduce((n, c) => n + c.unread, 0);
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
      <NativeTabs.Trigger name="(search)" role="search" hidden={!hasSearchTab}>
        <NativeTabs.Trigger.Label>{t("tabs.search")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(profile)">
        <NativeTabs.Trigger.Icon sf={{ default: "person", selected: "person.fill" }} md="person" />
        <NativeTabs.Trigger.Label>{t("tabs.profile")}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
    </View>
  );
}
