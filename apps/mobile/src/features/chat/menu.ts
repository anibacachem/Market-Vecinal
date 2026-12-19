import { ActionSheetIOS, Alert, Platform } from "react-native";

export type MenuOption = { label: string; destructive?: boolean; onPress: () => void };

/** Menú de acciones nativo: hoja de acciones en iOS y diálogo en Android. */
export function showMenu(title: string | undefined, options: MenuOption[], cancelLabel: string) {
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...options.map((o) => o.label), cancelLabel],
        cancelButtonIndex: options.length,
        destructiveButtonIndex: options.map((o, i) => (o.destructive ? i : -1)).filter((i) => i >= 0),
      },
      (i) => options[i]?.onPress(),
    );
  } else {
    Alert.alert(title ?? "", undefined, [
      ...options.map((o) => ({ text: o.label, style: o.destructive ? ("destructive" as const) : ("default" as const), onPress: o.onPress })),
      { text: cancelLabel, style: "cancel" as const },
    ]);
  }
}
