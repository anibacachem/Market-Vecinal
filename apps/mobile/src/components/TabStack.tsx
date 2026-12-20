import { Stack } from "expo-router";
import { useMemo } from "react";
import { Platform } from "react-native";
import { useTheme } from "@/design-system/theme";

/**
 * Pila de cada pestaña.
 * iOS: sin cabecera salvo que se pida (Explorar, por el buscador); título grande dentro del contenido. Con cabecera: translúcida sin título (el título grande va dentro del contenido, ver ScreenTitle) y buscador/botones nativos.
 * Android: cabecera Material opaca con el título de la pestaña (la transparente se superponía al contenido).
 */
export function TabStack({ title, iosHeader = false }: { title: string; iosHeader?: boolean }) {
  const { colors, isDark, reduceTransparency } = useTheme();
  const options = useMemo(
    () =>
      Platform.OS === "ios"
        ? {
            headerShown: iosHeader,
            title: "",
            headerTransparent: !reduceTransparency,
            headerBlurEffect: isDark ? ("systemChromeMaterialDark" as const) : ("systemChromeMaterialLight" as const),
            headerShadowVisible: false,
            headerStyle: reduceTransparency ? { backgroundColor: colors.background } : undefined,
            headerTintColor: colors.primary,
            contentStyle: { backgroundColor: colors.background },
          }
        : {
            title,
            headerTransparent: false,
            headerShadowVisible: false,
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.primary,
            headerTitleStyle: { color: colors.textPrimary, fontWeight: "700" as const },
            contentStyle: { backgroundColor: colors.background },
          },
    [title, iosHeader, colors, isDark, reduceTransparency],
  );
  return <Stack screenOptions={options} />;
}
