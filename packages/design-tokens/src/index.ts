/**
 * Tokens de diseño de Nuva — dirección lila pastel y blanco. PROVISIONAL: la paleta final
 * se define con la identidad de marca. Los componentes usan SOLO tokens semánticos.
 */
export const palette = {
  lilac: { 50: "#F6F5FE", 100: "#E9EBF8", 200: "#D9DBF7", 300: "#C6CDF5", 500: "#8B88E0", 600: "#5E64A2", 700: "#4A5088" },
  ink: { 900: "#1D1B2E", 700: "#3D3A57", 500: "#625F7C" },
  white: "#FFFFFF",
  green: { 600: "#2A7A4B" },
  amber: { 700: "#8F5A00" },
  red: { 600: "#B42318" },
  blue: { 600: "#315F9D" },
} as const;

export const lightTheme = {
  background: "#FFFFFF",
  surface: palette.lilac[50],
  surfaceMuted: palette.lilac[100],
  border: palette.lilac[200],
  /** Contorno de controles (campos, casillas): ≥ 3:1 sobre blanco (WCAG 1.4.11). */
  outline: "#7C82B8",
  separator: "rgba(75,71,153,0.14)",
  fill: "rgba(95,91,176,0.10)",
  scrim: "rgba(20,18,40,0.38)",
  glass: "rgba(255,255,255,0.72)",
  glassSolid: "#FFFFFF",
  textPrimary: palette.ink[900],
  textSecondary: palette.ink[500],
  primary: palette.lilac[600],
  primaryPressed: palette.lilac[700],
  primarySoft: palette.lilac[100],
  onPrimary: palette.white,
  success: palette.green[600],
  warning: palette.amber[700],
  error: palette.red[600],
  info: palette.blue[600],
} as const;

export type Theme = { [K in keyof typeof lightTheme]: string };

export const darkTheme: Theme = {
  background: "#0F0E17",
  surface: "#1A1928",
  surfaceMuted: "#252338",
  border: "#2F2D47",
  outline: "#7B79A8",
  separator: "rgba(220,218,255,0.14)",
  fill: "rgba(200,206,245,0.14)",
  scrim: "rgba(0,0,0,0.6)",
  glass: "rgba(15,14,23,0.72)",
  glassSolid: "#14131F",
  textPrimary: "#F1F0FA",
  textSecondary: "#B4B1CC",
  primary: "#A9A6F0",
  primaryPressed: "#BDBBF5",
  primarySoft: "#2A2850",
  onPrimary: "#14122B",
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
