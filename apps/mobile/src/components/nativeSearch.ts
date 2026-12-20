import { Platform } from "react-native";

/** iOS 26+: el buscar vive en la barra de pestañas como pestaña de sistema (UISearchTab), separada y flotante. */
export const hasSearchTab = Platform.OS === "ios" && parseFloat(String(Platform.Version)) >= 26;
