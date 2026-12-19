import { create } from "zustand";

/** Comunidad seleccionada en la UI. NO concede acceso: el acceso lo decide la BD (RLS). */
type State = { activeCommunityId: string | null; setActive: (id: string | null) => void };
export const useActiveCommunity = create<State>((set) => ({
  activeCommunityId: null,
  setActive: (id) => set({ activeCommunityId: id }),
}));
