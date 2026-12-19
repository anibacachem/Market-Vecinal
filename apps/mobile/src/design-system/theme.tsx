import { darkTheme, lightTheme, radii, spacing, typography, type Theme } from "@nuva/design-tokens";
import { createContext, useContext, type ReactNode } from "react";
import { useColorScheme } from "react-native";

type ThemeValue = { colors: Theme; spacing: typeof spacing; radii: typeof radii; typography: typeof typography };
const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const value: ThemeValue = { colors: scheme === "dark" ? darkTheme : lightTheme, spacing, radii, typography };
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme debe usarse dentro de <ThemeProvider>");
  return ctx;
}
