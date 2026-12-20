import { Platform } from "react-native";

/**
 * iOS 26+: se deja el material por defecto del sistema (Liquid Glass, el título aparece sobre cristal al desplazar).
 * iOS anterior: desenfoque fino. Android: no aplica.
 */
export const headerBlur: { headerBlurEffect?: "systemUltraThinMaterial" } =
  Platform.OS === "ios" && parseFloat(String(Platform.Version)) < 26 ? { headerBlurEffect: "systemUltraThinMaterial" } : {};
