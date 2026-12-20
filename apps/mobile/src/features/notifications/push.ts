import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { registerToken } from "./repository";

export { routeForNotification } from "./routes";

export type PushState = "granted" | "denied" | "undetermined" | "unsupported";

/** Cómo se muestra un aviso mientras la app está abierta: banner discreto, sin sonido ni globo en el ícono. */
export function configureForegroundNotifications() {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
  } catch { /* entorno sin soporte (p. ej. Expo Go en Android) */ }
}

/** Escucha toques sobre notificaciones; devuelve la función para dejar de escuchar. Nunca lanza. */
export function listenNotificationTaps(onTap: (kind: string, data: Record<string, unknown>) => void): () => void {
  try {
    const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
      const d = (resp.notification.request.content.data ?? {}) as Record<string, unknown>;
      onTap(String(d.kind ?? ""), d);
    });
    return () => sub.remove();
  } catch {
    return () => {};
  }
}

export async function getPushState(): Promise<PushState> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === "granted" ? "granted" : status === "denied" ? "denied" : "undetermined";
  } catch {
    return "unsupported";
  }
}

/** Pide el permiso (solo cuando el usuario lo decide) y registra el token del dispositivo en el backend. */
export async function enablePush(): Promise<PushState> {
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== "granted") return status === "denied" ? "denied" : "undetermined";
    await syncPushToken();
    return "granted";
  } catch {
    return "unsupported"; // p. ej. Expo Go en Android no soporta push remoto
  }
}

/** Si ya hay permiso, mantiene vigente el token (se llama al iniciar sesión). Nunca lanza. */
export async function syncPushToken(): Promise<void> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return;
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", { name: "Nuva", importance: Notifications.AndroidImportance.DEFAULT });
    }
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await registerToken(data, Platform.OS === "ios" ? "ios" : "android");
  } catch {
    /* sin token no hay push, pero la bandeja dentro de la app sigue funcionando */
  }
}

