import { Platform } from "react-native";

/** Android: la búsqueda es la nativa de la barra superior. iOS: círculo flotante sobre la barra de pestañas que se amplía. */
export const hasHeaderSearch = Platform.OS === "android";
