import { useMemo } from "react";
import { useActiveCommunity } from "@/stores/activeCommunity";
import { useMemberships } from "./hooks";

/** Membresía activa seleccionada (o la primera activa si aún no se eligió). */
export function useActiveMembership() {
  const { data, ...query } = useMemberships();
  const selected = useActiveCommunity((s) => s.activeCommunityId);
  const membership = useMemo(() => {
    const actives = (data ?? []).filter((m) => m.status === "active" && m.community);
    return actives.find((m) => m.community?.id === selected) ?? actives[0] ?? null;
  }, [data, selected]);
  return { ...query, memberships: data ?? [], membership };
}
