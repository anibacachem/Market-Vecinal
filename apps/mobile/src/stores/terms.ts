import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

const KEY = "nuva.terms.accepted.v1";
type State = { ready: boolean; accepted: boolean; load: () => Promise<void>; accept: () => Promise<void> };

/** Aceptación local de términos (versionada). La versión final con registro en servidor llega con el texto legal aprobado. */
export const useTerms = create<State>((set) => ({
  ready: false,
  accepted: false,
  load: async () => {
    try { set({ accepted: (await SecureStore.getItemAsync(KEY)) === "1", ready: true }); } catch { set({ ready: true }); }
  },
  accept: async () => {
    try { await SecureStore.setItemAsync(KEY, "1"); } catch { /* sigue en memoria */ }
    set({ accepted: true });
  },
}));
