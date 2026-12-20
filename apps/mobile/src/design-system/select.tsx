import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PressableScale, Text, haptic } from "./components";
import { useTheme } from "./theme";

export type SelectOption<T extends string> = { value: T; label: string; disabled?: boolean };

type Common<T extends string> = {
  label: string;
  options: SelectOption<T>[];
  placeholder?: string;
  doneLabel: string;
  error?: string;
  /** Texto del campo cuando hay valores (por defecto: etiquetas separadas por coma). */
  summary?: (labels: string[]) => string;
};
type Single<T extends string> = Common<T> & { multiple?: false; value: T | null; onChange: (v: T) => void };
type Multi<T extends string> = Common<T> & { multiple: true; value: T[]; onChange: (v: T[]) => void; max?: number };

/**
 * Campo de selección con hoja inferior nativa (como el selector desplegable de iOS).
 * Una opción: elige y se cierra. Varias: marca y suma, se cierra con «Listo».
 */
export function SelectField<T extends string>(props: Single<T> | Multi<T>) {
  const { colors, radii, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const selected: T[] = props.multiple ? props.value : props.value ? [props.value] : [];
  const labels = selected.map((v) => props.options.find((o) => o.value === v)?.label ?? v);
  const text = labels.length === 0 ? (props.placeholder ?? "") : props.summary ? props.summary(labels) : labels.join(", ");

  const toggle = (o: SelectOption<T>) => {
    if (o.disabled) return;
    haptic("light");
    if (!props.multiple) { props.onChange(o.value); setOpen(false); return; }
    const has = props.value.includes(o.value);
    if (!has && props.max && props.value.length >= props.max) return;
    props.onChange(has ? props.value.filter((v) => v !== o.value) : [...props.value, o.value]);
  };

  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="footnote" style={{ marginLeft: spacing.xs, fontWeight: "600", color: colors.textPrimary }}>{props.label}</Text>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${props.label}: ${text}`}
        accessibilityHint="Abre una lista para elegir"
        scaleTo={0.99}
        onPress={() => setOpen(true)}
        style={{ minHeight: 50, borderRadius: radii.md, paddingHorizontal: spacing.lg, backgroundColor: colors.background, borderWidth: props.error ? 2 : 1, borderColor: props.error ? colors.error : colors.outline, flexDirection: "row", alignItems: "center", gap: spacing.sm }}
      >
        <Text numberOfLines={1} style={{ flex: 1, color: labels.length ? colors.textPrimary : colors.textSecondary }}>{text}</Text>
        <Ionicons name="chevron-expand" size={20} color={colors.textSecondary} />
      </PressableScale>
      {props.error ? <Text variant="footnote" style={{ color: colors.error, marginLeft: spacing.xs }} accessibilityRole="alert">{props.error}</Text> : null}

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 0.5, borderBottomColor: colors.separator }}>
            <Text variant="headline" accessibilityRole="header" style={{ flex: 1 }}>{props.label}</Text>
            <PressableScale accessibilityRole="button" accessibilityLabel={props.doneLabel} onPress={() => setOpen(false)} style={{ minHeight: 44, justifyContent: "center", paddingLeft: spacing.md }}>
              <Text style={{ color: colors.primary, fontWeight: "700" }}>{props.doneLabel}</Text>
            </PressableScale>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}>
            {props.options.map((o, i) => {
              const on = selected.includes(o.value);
              return (
                <PressableScale
                  key={o.value}
                  accessibilityRole={props.multiple ? "checkbox" : "radio"}
                  accessibilityState={{ checked: on, disabled: !!o.disabled }}
                  scaleTo={0.99}
                  onPress={() => toggle(o)}
                  style={{ minHeight: 54, paddingHorizontal: spacing.lg, flexDirection: "row", alignItems: "center", gap: spacing.md, opacity: o.disabled ? 0.4 : 1, borderBottomWidth: i === props.options.length - 1 ? 0 : 0.5, borderBottomColor: colors.separator }}
                >
                  <Text style={{ flex: 1, fontWeight: on ? "600" : "400" }}>{o.label}</Text>
                  {on ? <Ionicons name="checkmark" size={22} color={colors.primary} /> : null}
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
