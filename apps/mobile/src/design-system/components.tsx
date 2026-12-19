import type { ReactNode } from "react";
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text as RNText, TextInput, View,
  type TextInputProps, type TextProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./theme";

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const style = { flexGrow: 1, padding: spacing.lg, paddingTop: spacing.lg + insets.top * 0, gap: spacing.lg };
  return scroll ? (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={style} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, backgroundColor: colors.background }, style]}>{children}</View>
  );
}

type Variant = "display" | "title" | "subtitle" | "body" | "caption";
export function Text({ variant = "body", secondary, style, ...rest }: TextProps & { variant?: Variant; secondary?: boolean }) {
  const { colors, typography } = useTheme();
  const weight = variant === "display" || variant === "title" ? "700" : variant === "subtitle" ? "600" : "400";
  return (
    <RNText
      {...rest}
      style={[{ color: secondary ? colors.textSecondary : colors.textPrimary, fontSize: typography.sizes[variant], fontWeight: weight }, style]}
    />
  );
}

export function Button({
  label, onPress, loading, disabled, variant = "primary",
}: { label: string; onPress: () => void; loading?: boolean; disabled?: boolean; variant?: "primary" | "ghost" }) {
  const { colors, radii, spacing } = useTheme();
  const off = disabled || loading;
  const primary = variant === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: 48, borderRadius: radii.md, paddingHorizontal: spacing.xl,
          backgroundColor: primary ? (pressed ? colors.primaryPressed : colors.primary) : "transparent",
          opacity: off ? 0.5 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? colors.onPrimary : colors.primary} />
      ) : (
        <RNText style={{ color: primary ? colors.onPrimary : colors.primary, fontSize: 16, fontWeight: "600" }}>{label}</RNText>
      )}
    </Pressable>
  );
}

export function TextField({ label, error, ...rest }: TextInputProps & { label: string; error?: string }) {
  const { colors, radii, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="caption" secondary>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textSecondary}
        {...rest}
        style={{
          minHeight: 48, borderRadius: radii.md, borderWidth: 1, paddingHorizontal: spacing.md,
          borderColor: error ? colors.error : colors.border, backgroundColor: colors.surface,
          color: colors.textPrimary, fontSize: 16,
        }}
      />
      {error ? <Text variant="caption" style={{ color: colors.error }} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  const { colors, radii, spacing } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.sm }}>
      {children}
    </View>
  );
}

export function Badge({ label, tone }: { label: string; tone: "success" | "warning" }) {
  const { colors, radii, spacing } = useTheme();
  return (
    <View style={{ alignSelf: "flex-start", borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: colors.primarySoft }}>
      <Text variant="caption" style={{ color: colors[tone], fontWeight: "600" }}>{label}</Text>
    </View>
  );
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View style={{ alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xxl }}>
      <Text variant="subtitle" style={{ textAlign: "center" }}>{title}</Text>
      <Text secondary style={{ textAlign: "center" }}>{body}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ button: { alignItems: "center", justifyContent: "center" } });

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const { colors, radii, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={{
        minHeight: 40, justifyContent: "center", paddingHorizontal: spacing.lg, borderRadius: radii.pill, borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primarySoft : colors.surface,
      }}
    >
      <RNText style={{ color: selected ? colors.primary : colors.textPrimary, fontWeight: selected ? "700" : "500" }}>{label}</RNText>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingVertical: spacing.xs }}>
      {children}
    </ScrollView>
  );
}

export function SwitchRow({ label, value, onValueChange }: { label: string; value: boolean; onValueChange: (v: boolean) => void }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
      <Text style={{ flex: 1 }}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ true: colors.primary, false: colors.border }}
      />
    </View>
  );
}
