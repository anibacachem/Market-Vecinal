import { darkTheme, lightTheme, radii, spacing, springs, textStyles, typography, type Theme } from "@nuva/design-tokens";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AccessibilityInfo, Appearance, useColorScheme } from "react-native";
import { useAppearance } from "@/stores/appearance";

type ThemeValue = {
  colors: Theme;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  textStyles: typeof textStyles;
  springs: typeof springs;
  isDark: boolean;
  /** "Reducir movimiento": sustituir deslizamientos/resortes por fundidos cortos. */
  reduceMotion: boolean;
  /** "Reducir transparencia": superficies sólidas, sin desenfoque. */
  reduceTransparency: boolean;
};
const ThemeContext = createContext<ThemeValue | null>(null);

function useAccessibilityFlag(read: () => Promise<boolean>, eventName: "reduceMotionChanged" | "reduceTransparencyChanged") {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    void read().then((v) => alive && setOn(v)).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener(eventName, (v) => setOn(v));
    return () => {
      alive = false;
      sub.remove();
    };
  }, [read, eventName]);
  return on;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const mode = useAppearance((s) => s.mode);
  const loadAppearance = useAppearance((s) => s.load);
  useEffect(() => { void loadAppearance(); }, [loadAppearance]);
  // Fuerza también los componentes nativos (barra de pestañas, cabeceras, desenfoque).
  useEffect(() => { Appearance.setColorScheme(mode === "system" ? "unspecified" : mode); }, [mode]);
  const system = useColorScheme();
  const scheme = mode === "system" ? system : mode;
  const reduceMotion = useAccessibilityFlag(AccessibilityInfo.isReduceMotionEnabled, "reduceMotionChanged");
  const reduceTransparency = useAccessibilityFlag(AccessibilityInfo.isReduceTransparencyEnabled, "reduceTransparencyChanged");
  const value = useMemo<ThemeValue>(
    () => ({
      colors: scheme === "dark" ? darkTheme : lightTheme, spacing, radii, typography, textStyles, springs,
      isDark: scheme === "dark", reduceMotion, reduceTransparency,
    }),
    [scheme, reduceMotion, reduceTransparency],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme debe usarse dentro de <ThemeProvider>");
  return ctx;
}
