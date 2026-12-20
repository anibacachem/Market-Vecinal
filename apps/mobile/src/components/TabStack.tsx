import { Stack } from "expo-router";
import { useMemo } from "react";
import { Platform } from "react-native";
import { useTheme } from "@/design-system/theme";

/**
 * Pila de cada pestaña con el título SIEMPRE visible.
 * iOS: cabecera translúcida (desenfoque) con título en línea. Android: cabecera Material opaca.
 */
export function TabStack({ title }: { title: string }) {
  const { colors, isDark, reduceTransparency } = useTheme();
  const options = useMemo(
    () => ({
      title,
      headerShown: true,
      headerLargeTitle: false,
      headerTransparent: Platform.OS === "ios" && !reduceTransparency,
      headerBlurEffect: isDark ? ("systemChromeMaterialDark" as const) : ("systemChromeMaterialLight" as const),
      headerShadowVisible: false,
      headerStyle: Platform.OS === "ios" && !reduceTransparency ? undefined : { backgroundColor: colors.background },
      headerTintColor: colors.primary,
      headerTitleStyle: { color: colors.textPrimary, fontWeight: "700" as const },
      contentStyle: { backgroundColor: colors.background },
    }),
    [title, colors, isDark, reduceTransparency],
  );
  return <Stack screenOptions={options} />;
}
