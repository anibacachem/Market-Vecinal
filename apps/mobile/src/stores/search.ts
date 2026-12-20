import { create } from "zustand";

type State = { open: boolean; text: string; setOpen: (v: boolean) => void; setText: (t: string) => void; collapse: () => void; close: () => void };

/** Estado del buscador flotante: lo que se escribe filtra Explorar. `collapse` lo contrae conservando el filtro; `close` lo limpia. */
export const useSearch = create<State>((set) => ({
  open: false,
  text: "",
  setOpen: (open) => set({ open }),
  setText: (text) => set({ text }),
  collapse: () => set({ open: false }),
  close: () => set({ open: false, text: "" }),
}));
