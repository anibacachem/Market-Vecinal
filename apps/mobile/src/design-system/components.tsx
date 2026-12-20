import { Ionicons } from "@expo/vector-icons";
import { Icon } from "./Icon";
import * as Haptics from "expo-haptics";
import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { useRef, useState, type ReactNode } from "react";
import { centered } from "./layout";
import {
  ActivityIndicator, Animated, Platform, Pressable, ScrollView, Switch, Text as RNText, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from "react-native";
import { useTheme } from "./theme";

/* ───────────── Tipografía ───────────── */
type Variant = "largeTitle" | "display" | "title" | "title2" | "subtitle" | "headline" | "body" | "callout" | "subhead" | "footnote" | "caption";
const ALIAS: Record<Variant, "largeTitle" | "title" | "title2" | "headline" | "body" | "callout" | "subhead" | "footnote" | "caption"> = {
  largeTitle: "largeTitle", display: "largeTitle", title: "title", title2: "title2", subtitle: "headline", headline: "headline",
  body: "body", callout: "callout", subhead: "subhead", footnote: "footnote", caption: "caption",
};

export function Text({ variant = "body", secondary, style, ...rest }: TextProps & { variant?: Variant; secondary?: boolean }) {
  const { colors, textStyles } = useTheme();
  const s = textStyles[ALIAS[variant]];
  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={1.6}
      style={[
        { color: secondary ? colors.textSecondary : colors.textPrimary, fontSize: s.size, lineHeight: s.lineHeight, fontWeight: s.weight, letterSpacing: s.tracking },
        style,
      ]}
    />
  );
}

/* ───────────── Pulsación: respuesta inmediata + resorte sin rebote ───────────── */
type HapticKind = "light" | "success" | "warning" | undefined;
function fire(kind: HapticKind) {
  if (!kind || Platform.OS === "web") return;
  if (kind === "light") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  else void Haptics.notificationAsync(kind === "success" ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
}
/** Háptico para momentos que lo merecen (confirmar, guardar, error). */
export const haptic = fire;

export function PressableScale({
  children, onPress, style, scaleTo = 0.97, haptic: kind, disabled, ...rest
}: Omit<PressableProps, "style" | "children"> & { children: ReactNode; style?: StyleProp<ViewStyle>; scaleTo?: number; haptic?: HapticKind }) {
  const { reduceMotion } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) =>
    // Críticamente amortiguado: damping = 2·√(stiffness·masa) → sin overshoot, parte del valor actual (interrumpible).
    Animated.spring(scale, { toValue: v, stiffness: 420, damping: 41, mass: 1, useNativeDriver: true }).start();
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => { if (!reduceMotion) to(scaleTo); rest.onPressIn?.(e); }}
      onPressOut={(e) => { if (!reduceMotion) to(1); rest.onPressOut?.(e); }}
      onPress={(e) => { fire(kind); onPress?.(e); }}
      hitSlop={rest.hitSlop ?? 6}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/* ───────────── Pantalla ───────────── */
export function Screen({ children, scroll = true, title, resetKey }: { children: ReactNode; scroll?: boolean; title?: string; resetKey?: number }) {
  const { colors, spacing } = useTheme();
  const style = { flexGrow: 1, padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.lg, ...centered() };
  const body = (
    <>
      {title ? <Text variant="largeTitle" accessibilityRole="header">{title}</Text> : null}
      {children}
    </>
  );
  return scroll ? (
    <ScrollView
      key={resetKey}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={style}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
    >
      {body}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, backgroundColor: colors.background }, style]}>{body}</View>
  );
}

/* ───────────── Botones ───────────── */
export function Button({
  label, onPress, loading, disabled, variant = "primary", haptic: kind,
}: { label: string; onPress: () => void; loading?: boolean; disabled?: boolean; variant?: "primary" | "ghost" | "tinted" | "destructive"; haptic?: HapticKind }) {
  const { colors, radii, spacing, textStyles } = useTheme();
  const off = disabled || loading;
  const bg = variant === "primary" ? colors.primary : variant === "tinted" ? colors.primarySoft : variant === "destructive" ? colors.fill : "transparent";
  const fg = variant === "primary" ? colors.onPrimary : variant === "destructive" ? colors.error : colors.primary;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={onPress}
      disabled={off}
      haptic={kind}
      style={{ minHeight: 50, borderRadius: radii.lg, paddingHorizontal: spacing.xl, backgroundColor: bg, opacity: off ? 0.45 : 1, alignItems: "center", justifyContent: "center" }}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <RNText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.4} style={{ color: fg, fontSize: textStyles.headline.size, fontWeight: "600", letterSpacing: textStyles.headline.tracking }}>{label}</RNText>
      )}
    </PressableScale>
  );
}

/* ───────────── Campos ───────────── */
export function TextField({ label, error, style, onFocus, onBlur, ...rest }: TextInputProps & { label: string; error?: string }) {
  const { colors, radii, spacing, textStyles } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="footnote" style={{ marginLeft: spacing.xs, fontWeight: "600", color: colors.textPrimary }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.primary}
        {...rest}
        onFocus={(e) => { setFocused(true); onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); onBlur?.(e); }}
        style={[
          {
            minHeight: 50, borderRadius: radii.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
            backgroundColor: colors.background, color: colors.textPrimary, fontSize: textStyles.body.size,
            borderWidth: focused || error ? 2 : 1, borderColor: error ? colors.error : focused ? colors.primary : colors.outline,
          },
          style,
        ]}
      />
      {error ? <Text variant="footnote" style={{ color: colors.error, marginLeft: spacing.xs }} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

/* ───────────── Superficies ───────────── */
export function Card({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  const { colors, radii, spacing, isDark } = useTheme();
  const style: ViewStyle = {
    backgroundColor: colors.surface, borderRadius: radii.xl, padding: spacing.lg, gap: spacing.md, borderWidth: 1, borderColor: colors.border,
    ...(isDark ? {} : { shadowColor: "#1D1B2E", shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 }),
  };
  return onPress ? <PressableScale onPress={onPress} accessibilityRole="button" style={style}>{children}</PressableScale> : <View style={style}>{children}</View>;
}

/** Sección agrupada estilo iOS ("inset grouped"): filas con separador fino dentro de una tarjeta redondeada. */
export function Section({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  const { colors, radii, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {title ? <Text variant="footnote" secondary style={{ marginLeft: spacing.lg, textTransform: "uppercase", letterSpacing: 0.4 }}>{title}</Text> : null}
      <View style={{ backgroundColor: colors.surface, borderRadius: radii.lg, overflow: "hidden" }}>{children}</View>
      {footer ? <Text variant="footnote" secondary style={{ marginHorizontal: spacing.lg }}>{footer}</Text> : null}
    </View>
  );
}

export function Row({ label, detail, onPress, destructive, last, right }: { label: string; detail?: string; onPress?: () => void; destructive?: boolean; last?: boolean; right?: ReactNode }) {
  const { colors, spacing } = useTheme();
  const content = (
    <View style={{ minHeight: 52, paddingHorizontal: spacing.lg, flexDirection: "row", alignItems: "center", gap: spacing.md }}>
      <View style={{ flex: 1, paddingVertical: spacing.md }}>
        <Text style={{ color: destructive ? colors.error : colors.textPrimary }}>{label}</Text>
        {detail ? <Text variant="subhead" secondary>{detail}</Text> : null}
      </View>
      {right}
      {last ? null : <View style={{ position: "absolute", left: spacing.lg, right: 0, bottom: 0, height: 0.5, backgroundColor: colors.separator }} />}
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ backgroundColor: pressed ? colors.fill : "transparent" })}>{content}</Pressable>
  ) : content;
}

/** Barra translúcida (material): el contenido se desplaza por debajo. Sólida si el usuario pide reducir transparencia. */
/** Cristal fino y transparente: el mismo material que usa la cabecera nativa al desplazar. */
export function CrystalBackground({ style, active = true }: { style?: StyleProp<ViewStyle>; active?: boolean }) {
  const { colors, reduceTransparency, isDark } = useTheme();
  if (reduceTransparency) return <View style={[{ flex: 1, backgroundColor: colors.glassSolid }, style]} />;
  // iOS 26+: Liquid Glass real del sistema. Antes de iOS 26 y en Android: desenfoque fino y transparente.
  if (Platform.OS === "ios" && isLiquidGlassAvailable()) return <GlassView glassEffectStyle={active ? "regular" : "none"} style={[{ flex: 1 }, style]} />;
  return <BlurView intensity={active ? 25 : 0} tint={isDark ? "systemUltraThinMaterialDark" : "systemUltraThinMaterialLight"} style={[{ flex: 1 }, style]} />;
}

export function GlassBackground({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors, reduceTransparency, isDark } = useTheme();
  if (reduceTransparency) return <View style={[{ flex: 1, backgroundColor: colors.glassSolid }, style]} />;
  return (
    <BlurView intensity={70} tint={isDark ? "systemChromeMaterialDark" : "systemChromeMaterialLight"} style={[{ flex: 1, backgroundColor: colors.glass }, style]} />
  );
}

export function Badge({ label, tone }: { label: string; tone: "success" | "warning" | "error" | "info" }) {
  const { colors, radii, spacing } = useTheme();
  return (
    <View style={{ alignSelf: "flex-start", borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: 3, backgroundColor: colors.fill }}>
      <Text variant="caption" style={{ color: colors[tone], fontWeight: "700" }}>{label}</Text>
    </View>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const { colors } = useTheme();
  const initials = name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "·";
  return (
    <View accessibilityElementsHidden importantForAccessibility="no" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }}>
      <RNText style={{ color: colors.primary, fontWeight: "700", fontSize: size * 0.38 }}>{initials}</RNText>
    </View>
  );
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View style={{ alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg }}>
      <Text variant="title2" style={{ textAlign: "center" }}>{title}</Text>
      {body ? <Text secondary style={{ textAlign: "center" }}>{body}</Text> : null}
      {children ? <View style={{ marginTop: spacing.md, alignSelf: "stretch" }}>{children}</View> : null}
    </View>
  );
}

/* ───────────── Filtros ───────────── */
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const { colors, radii, spacing } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      haptic="light"
      scaleTo={0.94}
      style={{ minHeight: 38, justifyContent: "center", paddingHorizontal: spacing.lg, borderRadius: radii.pill, backgroundColor: selected ? colors.primary : colors.background, borderWidth: 1, borderColor: selected ? colors.primary : colors.outline }}
    >
      <Text variant="subhead" style={{ color: selected ? colors.onPrimary : colors.textPrimary, fontWeight: selected ? "700" : "500" }}>{label}</Text>
    </PressableScale>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <ScrollView horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingVertical: spacing.xs }}>
      {children}
    </ScrollView>
  );
}

export function SwitchRow({ label, value, onValueChange }: { label: string; value: boolean; onValueChange: (v: boolean) => void }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
      <Text style={{ flex: 1 }}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={(v) => { fire("light"); onValueChange(v); }} trackColor={{ true: colors.primary, false: colors.fill }} />
    </View>
  );
}

/* ───────────── Barra de navegación propia (translúcida) ───────────── */
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function NavBar({ title, subtitle, right, onBack }: { title: string; subtitle?: string; right?: ReactNode; onBack?: () => void }) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top, borderBottomWidth: 0.5, borderBottomColor: colors.separator }}>
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}><GlassBackground /></View>
      <View style={{ minHeight: 52, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.sm, gap: spacing.xs }}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Volver" onPress={onBack ?? (() => router.back())} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Icon name="chevron-back" size={28} color={colors.primary} />
        </PressableScale>
        <View style={{ flex: 1 }}>
          <Text variant="headline" numberOfLines={1} accessibilityRole="header">{title}</Text>
          {subtitle ? <Text variant="footnote" secondary numberOfLines={1}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
    </View>
  );
}

export function IconButton({ name, label, onPress }: { name: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} scaleTo={0.88} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
      <Icon name={name} size={24} color={colors.primary} />
    </PressableScale>
  );
}
