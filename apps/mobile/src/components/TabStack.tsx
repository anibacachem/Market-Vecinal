import { Stack } from "expo-router";
import { useMemo } from "react";
import { useTheme } from "@/design-system/theme";

/** Pila nativa de iOS con título grande que se contrae y cabecera translúcida (el look de las apps de Apple). */
export function TabStack({ title }: { title: string }) {
  const { colors, isDark, reduceTransparency } = useTheme();
  const options = useMemo(
    () => ({
      title,
      headerLargeTitle: true,
      headerTransparent: !reduceTransparency,
      headerBlurEffect: isDark ? ("systemChromeMaterialDark" as const) : ("systemChromeMaterialLight" as const),
      headerLargeTitleShadowVisible: false,
      headerShadowVisible: false,
      headerLargeStyle: { backgroundColor: colors.background },
      headerStyle: reduceTransparency ? { backgroundColor: colors.background } : undefined,
      headerTintColor: colors.primary,
      headerTitleStyle: { color: colors.textPrimary },
      headerLargeTitleStyle: { color: colors.textPrimary },
      contentStyle: { backgroundColor: colors.background },
    }),
    [title, colors, isDark, reduceTransparency],
  );
  return <Stack screenOptions={options} />;
}
