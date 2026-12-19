/**
 * Tokens de diseño de Nuva — dirección "Urban Local" (terracota). PROVISIONAL: la paleta final
 * se define con la identidad de marca. Los componentes usan SOLO tokens semánticos.
 */
export const palette = {
  terracotta: { 50: "#FBF1EC", 100: "#F5DDD2", 300: "#E3A68B", 500: "#C4623A", 600: "#A94E2B", 700: "#8A3E22" },
  sand: { 50: "#FAF7F2", 100: "#F1EBE1", 200: "#E3DACB" },
  ink: { 900: "#2A211C", 700: "#4A3E37", 500: "#6E6058" },
  white: "#FFFFFF",
  green: { 600: "#2F7A4B" },
  amber: { 700: "#8F5A00" },
  red: { 600: "#B42318" },
  blue: { 600: "#315F9D" },
} as const;

export const lightTheme = {
  background: palette.sand[50],
  surface: palette.white,
  surfaceMuted: palette.sand[100],
  border: palette.sand[200],
  textPrimary: palette.ink[900],
  textSecondary: palette.ink[500],
  primary: palette.terracotta[600],
  primaryPressed: palette.terracotta[700],
  primarySoft: palette.terracotta[50],
  onPrimary: palette.white,
  success: palette.green[600],
  warning: palette.amber[700],
  error: palette.red[600],
  info: palette.blue[600],
} as const;

export type Theme = { [K in keyof typeof lightTheme]: string };

export const darkTheme: Theme = {
  background: "#1C1612",
  surface: "#26201B",
  surfaceMuted: "#2F2822",
  border: "#3B332C",
  textPrimary: "#F4EEE7",
  textSecondary: "#BDB1A6",
  primary: "#E3875F",
  primaryPressed: "#EE9D7A",
  primarySoft: "#3A241B",
  onPrimary: "#1C1612",
  success: "#5CBB80",
  warning: "#E2A93C",
  error: "#F2877C",
  info: "#7FA8E0",
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radii = { sm: 12, md: 16, lg: 20, pill: 999 } as const;
export const typography = {
  fontFamily: "Manrope",
  sizes: { caption: 12, body: 16, subtitle: 18, title: 22, display: 28 },
} as const;
