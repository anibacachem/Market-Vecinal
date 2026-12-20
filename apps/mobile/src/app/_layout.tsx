import "@/localization";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Image } from "expo-image";
import { Stack, router, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "@/design-system/theme";
import { SessionProvider, useSession } from "@/features/auth/SessionProvider";
import { configureForegroundNotifications, listenNotificationTaps, routeForNotification, syncPushToken } from "@/features/notifications/push";
import { useTerms } from "@/stores/terms";

configureForegroundNotifications();

function RootNavigator() {
  const { session, loading } = useSession();
  const { colors, isDark, reduceMotion } = useTheme();
  const { ready, accepted, load } = useTerms();
  useEffect(() => { void load(); }, [load]);
  const pathname = usePathname();
  // Push: mantener vigente el token y abrir la pantalla correcta al tocar una notificación.
  useEffect(() => {
    if (!session || !accepted) return;
    void syncPushToken();
    return listenNotificationTaps((kind, d) => {
      const target = routeForNotification(kind, d);
      if (target) router.push(target as never);
    });
  }, [session, accepted]);
  const needsOnboarding = !!session && !accepted;
  // Sin ruta para "/" mientras no se aceptan los términos, el router cae en otra pantalla: lo llevamos al onboarding.
  useEffect(() => {
    if (ready && !loading && needsOnboarding && pathname !== "/onboarding" && pathname !== "/terms") router.replace("/onboarding");
    if (ready && !loading && !!session && accepted && pathname === "/onboarding") router.replace("/");
  }, [ready, loading, needsOnboarding, pathname, session, accepted]);
  if (loading || !ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
        <Image source={require("../../assets/brand/logo.png")} style={{ width: 120, height: 155 }} contentFit="contain" accessibilityLabel="Nuva" />
        <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
      </View>
    );
  }
  return (
    <>
    <StatusBar style={isDark ? "light" : "dark"} />
    <Stack screenOptions={{
      headerShown: false,
      // Transición suave en todas las pantallas; con "reducir movimiento" se usa un fundido.
      animation: reduceMotion ? "fade" : Platform.OS === "android" ? "slide_from_right" : "default",
      animationDuration: 320,
      fullScreenGestureEnabled: true,
    }}>
      <Stack.Protected guard={!!session && !accepted}>
        <Stack.Screen name="onboarding" options={{ animation: "fade" }} />
      </Stack.Protected>
      <Stack.Protected guard={!!session && accepted}>
        <Stack.Screen name="(app)" options={{ animation: "fade" }} />
        <Stack.Screen name="join" options={{ presentation: "modal", animation: reduceMotion ? "fade" : "slide_from_bottom" }} />
        <Stack.Screen name="scan" options={{ presentation: "fullScreenModal", animation: "fade" }} />
        <Stack.Screen name="listing/[id]" />
        <Stack.Screen name="listing/edit" options={{ presentation: "modal", animation: reduceMotion ? "fade" : "slide_from_bottom" }} />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="order/new" options={{ presentation: "modal", animation: reduceMotion ? "fade" : "slide_from_bottom" }} />
        <Stack.Screen name="orders" />
        <Stack.Screen name="rate" options={{ presentation: "modal", animation: reduceMotion ? "fade" : "slide_from_bottom" }} />
        <Stack.Screen name="report" options={{ presentation: "modal", animation: reduceMotion ? "fade" : "slide_from_bottom" }} />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="wanted/index" />
        <Stack.Screen name="wanted/new" options={{ presentation: "modal", animation: reduceMotion ? "fade" : "slide_from_bottom" }} />
        <Stack.Screen name="wanted/[id]" />
        <Stack.Screen name="seller/[id]" />
        <Stack.Screen name="community/manage" />
      </Stack.Protected>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="terms" options={{ presentation: "modal", animation: reduceMotion ? "fade" : "slide_from_bottom" }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
      </Stack.Protected>
    </Stack>
    </>
  );
}

export default function RootLayout() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={client}>
          <SessionProvider>
            <RootNavigator />
          </SessionProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
