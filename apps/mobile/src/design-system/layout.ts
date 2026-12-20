import { Platform, useWindowDimensions } from "react-native";

export const CONTENT_MAX = 720; // formularios, listas y chat
export const GRID_MAX = 1120; // grillas de publicaciones
const CARD_MIN = 170;

/** Métricas responsivas: teléfono, tablet y ventanas anchas. La grilla agrega columnas según el ancho disponible. */
export function useLayout() {
  const { width } = useWindowDimensions();
  const gutter = 16;
  const gap = 12;
  const gridWidth = Math.min(width, GRID_MAX);
  const columns = Math.max(2, Math.min(6, Math.floor((gridWidth - gutter * 2 + gap) / (CARD_MIN + gap))));
  const cardWidth = (gridWidth - gutter * 2 - gap * (columns - 1)) / columns;
  return { width, columns, cardWidth, gap, gutter, isTablet: width >= 600, gridWidth };
}

/** Estilo para centrar y limitar el ancho del contenido en pantallas grandes. */
export const centered = (max: number = CONTENT_MAX) => ({ width: "100%" as const, maxWidth: max, alignSelf: "center" as const });

export const isIOS = Platform.OS === "ios";
