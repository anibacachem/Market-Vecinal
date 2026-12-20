import { create } from "zustand";

type State = { text: string; setText: (t: string) => void; close: () => void };

/** Texto del buscador nativo (barra de la cabecera): filtra la pantalla de Explorar. */
export const useSearch = create<State>((set) => ({
  text: "",
  setText: (text) => set({ text }),
  close: () => set({ text: "" }),
}));
