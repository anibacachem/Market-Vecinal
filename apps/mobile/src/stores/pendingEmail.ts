import { create } from "zustand";

/** Correo al que se envió el código de acceso. Respaldo por si el parámetro de ruta llega vacío. */
export const usePendingEmail = create<{ email: string; set: (email: string) => void }>((set) => ({
  email: "",
  set: (email) => set({ email }),
}));
