import { Platform } from "react-native";

/** iOS 26+: el buscar es un círculo en la barra de herramientas inferior (sobre la barra de pestañas) que se amplía al tocarlo. */
export const hasToolbarSearch = Platform.OS === "ios" && parseFloat(String(Platform.Version)) >= 26;
