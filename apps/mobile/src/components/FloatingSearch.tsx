import { router, useSegments } from "expo-router";
import { Icon } from "@/design-system/Icon";
import { useEffect, useRef, useState, type ElementRef } from "react";
import { useTranslation } from "react-i18next";
import { Keyboard, LayoutAnimation, Platform, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlassBackground, PressableScale } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useSearch } from "@/stores/search";

const CIRCLE = 56;

/**
 * Buscador flotante (estilo Rappi): un botón de vidrio sobre la barra de pestañas que se despliega en una barra larga
 * sobre el teclado. Lo que se escribe filtra Explorar. Misma pieza en iOS y Android.
 */
export function FloatingSearch() {
  const { t } = useTranslation();
  const { colors, spacing, reduceMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const segments = useSegments() as string[];
  const { open, text, setOpen, setText, collapse, close } = useSearch();
  const [kb, setKb] = useState(0);
  const input = useRef<ElementRef<typeof TextInput>>(null);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", (e) => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKb(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const onExplore = segments.includes("(explore)");
  const onPublish = segments.includes("(publish)");
  const visible = onExplore || segments.includes("(favorites)");
  // Mis publicaciones: el mismo círculo flotante, a la misma altura que la lupa, pero para crear una publicación.
  if (onPublish) {
    const bottomAdd = insets.bottom + (Platform.OS === "android" ? 92 : 64);
    return (
      <View pointerEvents="box-none" style={{ position: "absolute", right: spacing.lg, bottom: bottomAdd }}>
        <PressableScale accessibilityRole="button" accessibilityLabel={t("mine.create")} haptic="light" onPress={() => router.push("/listing/edit")}
          style={{ width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: 1, borderColor: colors.separator, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}><GlassBackground /></View>
          <Icon name="add" size={26} color={colors.primary} />
        </PressableScale>
      </View>
    );
  }
  if (!visible && !open) return null;

  const animate = () => { if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); };
  const expand = () => {
    animate();
    setOpen(true);
    if (!onExplore) router.navigate("/(app)/(explore)");
    setTimeout(() => input.current?.focus(), 120);
  };
  const dismiss = () => { animate(); Keyboard.dismiss(); close(); };
  const collapseKeepingFilter = () => { animate(); Keyboard.dismiss(); collapse(); };

  // iOS: el teclado se superpone, hay que subir la barra. Android: la ventana se encoge sola (insets ya cambian).
  const bottom = kb > 0 ? (Platform.OS === "android" ? spacing.sm : kb + spacing.sm) : insets.bottom + (Platform.OS === "android" ? 92 : 64);
  const glass = { overflow: "hidden" as const, borderWidth: 1, borderColor: colors.separator, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 };

  if (!open) {
    return (
      <View pointerEvents="box-none" style={{ position: "absolute", right: spacing.lg, bottom }}>
        <PressableScale accessibilityRole="button" accessibilityLabel={t("catalog.searchOpen")} onPress={expand}
          style={{ width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: "center", justifyContent: "center", ...glass }}>
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}><GlassBackground /></View>
          <Icon name="search" size={24} color={text ? colors.primary : colors.textPrimary} />
        {text ? <View style={{ position: "absolute", top: 12, right: 12, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }} /> : null}
        </PressableScale>
      </View>
    );
  }

  return (
    <>
    <Pressable accessible={false} importantForAccessibility="no" onPress={collapseKeepingFilter} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
    <View pointerEvents="box-none" style={{ position: "absolute", left: spacing.lg, right: spacing.lg, bottom, flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
      <View style={{ flex: 1, height: CIRCLE, borderRadius: CIRCLE / 2, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, gap: spacing.sm, ...glass }}>
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}><GlassBackground /></View>
        <Icon name="search" size={22} color={colors.textPrimary} />
        <TextInput
          ref={input}
          autoFocus
          value={text}
          onChangeText={setText}
          placeholder={t("catalog.searchPlaceholder")}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={t("catalog.searchPlaceholder")}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => Keyboard.dismiss()}
          style={{ flex: 1, fontSize: 17, color: colors.textPrimary, paddingVertical: 0 }}
        />
        {text ? (
          <PressableScale accessibilityRole="button" accessibilityLabel={t("catalog.searchClear")} onPress={() => { setText(""); input.current?.focus(); }} hitSlop={10}>
            <Icon name="close-circle" size={22} color={colors.textSecondary} />
          </PressableScale>
        ) : null}
      </View>
      <PressableScale accessibilityRole="button" accessibilityLabel={t("catalog.searchClose")} onPress={dismiss}
        style={{ width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: "center", justifyContent: "center", ...glass }}>
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}><GlassBackground /></View>
        <Icon name="close" size={24} color={colors.textPrimary} />
      </PressableScale>
    </View>
    </>
  );
}
