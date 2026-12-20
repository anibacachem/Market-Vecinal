import { create } from "zustand";

type State = { open: boolean; text: string; setOpen: (v: boolean) => void; setText: (t: string) => void; close: () => void };

/** Estado de la búsqueda flotante: lo que se escribe filtra la pantalla de Explorar. */
export const useSearch = create<State>((set) => ({
  open: false,
  text: "",
  setOpen: (open) => set({ open }),
  setText: (text) => set({ text }),
  close: () => set({ open: false, text: "" }),
}));
