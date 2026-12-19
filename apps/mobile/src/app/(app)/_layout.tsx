import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import type { ColorValue } from "react-native";
import { useTheme } from "@/design-system/theme";

type IconName = keyof typeof Ionicons.glyphMap;
const icon = (name: IconName) => ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} size={size} color={color as string} />;

export default function AppTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("tabs.explore"), tabBarIcon: icon("compass-outline") }} />
      <Tabs.Screen name="favorites" options={{ title: t("tabs.favorites"), tabBarIcon: icon("heart-outline") }} />
      <Tabs.Screen name="publish" options={{ title: t("tabs.publish"), tabBarIcon: icon("add-circle-outline") }} />
      <Tabs.Screen name="messages" options={{ title: t("tabs.messages"), tabBarIcon: icon("chatbubble-outline") }} />
      <Tabs.Screen name="profile" options={{ title: t("tabs.profile"), tabBarIcon: icon("person-outline") }} />
    </Tabs>
  );
}
