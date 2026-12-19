import { Stack } from "expo-router";

// Sin esto, la app podía abrir directamente en "verify" (sin haber pedido un código).
export const unstable_settings = { anchor: "sign-in" };

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
