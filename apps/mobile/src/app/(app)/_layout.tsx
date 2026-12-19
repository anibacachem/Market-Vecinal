import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import type { ColorValue } from "react-native";
import { GlassBackground } from "@/design-system/components";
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
        tabBarStyle: { position: "absolute", backgroundColor: "transparent", borderTopColor: colors.separator, borderTopWidth: 0.5, elevation: 0 },
        tabBarBackground: () => <GlassBackground />,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600", letterSpacing: 0.1 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("tabs.explore"), tabBarIcon: icon("compass") }} />
      <Tabs.Screen name="favorites" options={{ title: t("tabs.favorites"), tabBarIcon: icon("heart") }} />
      <Tabs.Screen name="publish" options={{ title: t("tabs.publish"), tabBarIcon: icon("add-circle") }} />
      <Tabs.Screen name="messages" options={{ title: t("tabs.messages"), tabBarIcon: icon("chatbubble") }} />
      <Tabs.Screen name="profile" options={{ title: t("tabs.profile"), tabBarIcon: icon("person") }} />
    </Tabs>
  );
}
