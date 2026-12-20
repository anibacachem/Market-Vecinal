import { Stack } from "expo-router";
import { useMemo } from "react";
import { Platform } from "react-native";
import { useTheme } from "@/design-system/theme";

/**
 * Pila de cada pestaña.
 * iOS: título grande a la izquierda en reposo; al deslizar se vuelve pequeño, centrado y sobre vidrio (nativo).
 * Android: cabecera Material.
 */
export function TabStack({ title }: { title: string }) {
  const { colors, isDark, reduceTransparency, reduceMotion } = useTheme();
  const glass = Platform.OS === "ios" && !reduceTransparency;
  const options = useMemo(
    () => ({
      title,
      headerShown: true,
      headerLargeTitle: Platform.OS === "ios",
      headerLargeTitleShadowVisible: false,
      headerLargeStyle: { backgroundColor: "transparent" },
      headerLargeTitleStyle: { color: colors.textPrimary },
      headerTransparent: glass,
      headerBlurEffect: isDark ? ("systemUltraThinMaterialDark" as const) : ("systemUltraThinMaterialLight" as const),
      headerShadowVisible: false,
      headerStyle: glass ? undefined : { backgroundColor: colors.background },
      headerTintColor: colors.primary,
      headerTitleStyle: { color: colors.textPrimary, fontWeight: "700" as const },
      contentStyle: { backgroundColor: colors.background },
      animation: reduceMotion ? ("fade" as const) : Platform.OS === "android" ? ("slide_from_right" as const) : ("default" as const),
    }),
    [title, colors, isDark, glass, reduceMotion],
  );
  return <Stack screenOptions={options} />;
}
