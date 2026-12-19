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
  background: "#F5F2EE",
  surface: palette.white,
  surfaceMuted: "#ECE7E0",
  border: "#E4DED5",
  separator: "rgba(60,45,35,0.14)",
  fill: "rgba(120,100,85,0.12)",
  scrim: "rgba(0,0,0,0.35)",
  glass: "rgba(250,247,243,0.72)",
  glassSolid: "#FAF7F3",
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
  background: "#120E0B",
  surface: "#1E1914",
  surfaceMuted: "#2A231D",
  border: "#342C25",
  separator: "rgba(255,240,225,0.14)",
  fill: "rgba(255,235,215,0.14)",
  scrim: "rgba(0,0,0,0.6)",
  glass: "rgba(24,19,15,0.72)",
  glassSolid: "#18130F",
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
export const radii = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/**
 * Escala tipográfica estilo iOS sobre la fuente del sistema (San Francisco): el tracking depende del
 * tamaño (negativo en títulos grandes, levemente positivo en texto pequeño) y el interlineado es
 * ajustado en títulos y holgado en cuerpo. `tracking` va en puntos (no em).
 */
export const textStyles = {
  largeTitle: { size: 34, lineHeight: 41, weight: "700", tracking: -0.7 },
  title: { size: 28, lineHeight: 34, weight: "700", tracking: -0.5 },
  title2: { size: 22, lineHeight: 28, weight: "700", tracking: -0.3 },
  headline: { size: 17, lineHeight: 22, weight: "600", tracking: -0.2 },
  body: { size: 17, lineHeight: 24, weight: "400", tracking: -0.1 },
  callout: { size: 16, lineHeight: 22, weight: "400", tracking: -0.05 },
  subhead: { size: 15, lineHeight: 20, weight: "400", tracking: 0 },
  footnote: { size: 13, lineHeight: 18, weight: "400", tracking: 0.05 },
  caption: { size: 12, lineHeight: 16, weight: "500", tracking: 0.2 },
} as const;
export type TypeVariant = keyof typeof textStyles;

/** Resortes críticamente amortiguados (sin rebote) por defecto; rebote solo con gestos de impulso. */
export const springs = {
  press: { damping: 1, response: 0.25 },
  move: { damping: 1, response: 0.4 },
  sheet: { damping: 0.8, response: 0.3 },
} as const;

/** Compatibilidad con el código existente. */
export const typography = {
  fontFamily: "System",
  sizes: { caption: 12, body: 17, subtitle: 17, title: 28, display: 34 },
} as const;
