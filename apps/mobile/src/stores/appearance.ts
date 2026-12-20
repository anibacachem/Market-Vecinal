import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

export type Appearance = "light" | "dark" | "system";
const KEY = "nuva.appearance.v1";
type State = { mode: Appearance; load: () => Promise<void>; set: (m: Appearance) => Promise<void> };

/** Preferencia de apariencia. Por defecto: claro. */
export const useAppearance = create<State>((set) => ({
  mode: "light",
  load: async () => {
    try {
      const v = await SecureStore.getItemAsync(KEY);
      if (v === "light" || v === "dark" || v === "system") set({ mode: v });
    } catch { /* usa el valor por defecto */ }
  },
  set: async (m) => {
    set({ mode: m });
    try { await SecureStore.setItemAsync(KEY, m); } catch { /* queda en memoria */ }
  },
}));
