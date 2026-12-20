import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps } from "react";

type IonName = keyof typeof Ionicons.glyphMap;

/**
 * Iconos minimalistas de trazo redondeado para toda la app (Feather; MaterialCommunity para lo que Feather no tiene).
 * Los rellenos (corazón/estrella activos) siguen en Ionicons. Se recibe el nombre Ionicons para no tocar cada pantalla.
 */
const FEATHER: Partial<Record<IonName, ComponentProps<typeof Feather>["name"]>> = {
  "heart-outline": "heart", search: "search", close: "x", "close-circle": "x-circle", checkmark: "check", "checkmark-circle": "check-circle",
  "chevron-forward": "chevron-right", "chevron-back": "chevron-left", "chevron-expand": "chevron-down", add: "plus",
  "ellipsis-horizontal": "more-horizontal", "ellipsis-horizontal-circle": "more-horizontal", camera: "camera", apps: "grid", pricetag: "tag",
  "star-outline": "star", "swap-horizontal": "repeat", "swap-horizontal-outline": "repeat", "repeat-outline": "repeat", "lock-closed": "lock",
  "link-outline": "link", gift: "gift", "gift-outline": "gift", cash: "dollar-sign", "cash-outline": "dollar-sign", people: "users",
  "phone-portrait": "smartphone", "arrow-up": "arrow-up", "radio-button-off": "circle", "ellipse-outline": "circle", basket: "shopping-bag",
  cafe: "coffee", home: "home", leaf: "feather", construct: "tool", school: "book-open", "person-outline": "user", person: "user",
  "chatbubble-outline": "message-circle", notifications: "bell", "notifications-outline": "bell", "share-outline": "share", "time-outline": "clock",
};
const MATERIAL: Partial<Record<IonName, ComponentProps<typeof MaterialCommunityIcons>["name"]>> = {
  restaurant: "silverware-fork-knife", shirt: "tshirt-crew-outline", paw: "paw-outline",
};

export function Icon({ name, size = 24, color }: { name: IonName; size?: number; color?: string }) {
  const f = FEATHER[name];
  if (f) return <Feather name={f} size={size} color={color} />;
  const m = MATERIAL[name];
  if (m) return <MaterialCommunityIcons name={m} size={size} color={color} />;
  return <Ionicons name={name} size={size} color={color} />;
}
