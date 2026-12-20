import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useActiveMembership } from "@/features/communities/useActiveMembership";
import * as repo from "./repository";

const keys = { list: (c: string) => ["wanted", c] as const, one: (id: string) => ["wanted-one", id] as const, responses: (id: string) => ["wanted-responses", id] as const };

export function useWantedList() {
  const { membership } = useActiveMembership();
  const communityId = membership?.community?.id ?? "";
  return useQuery({ queryKey: keys.list(communityId), queryFn: () => repo.listWanted(communityId), enabled: !!communityId });
}
export const useWanted = (id: string) => useQuery({ queryKey: keys.one(id), queryFn: () => repo.getWanted(id), enabled: !!id });
export const useWantedResponses = (id: string, enabled: boolean) => useQuery({ queryKey: keys.responses(id), queryFn: () => repo.listResponses(id), enabled: !!id && enabled });

export function useCreateWanted() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: repo.createWanted, onSuccess: () => qc.invalidateQueries({ queryKey: ["wanted"] }) });
}
export function useRespondWanted(postId: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: repo.respondWanted, onSuccess: () => qc.invalidateQueries({ queryKey: keys.responses(postId) }) });
}
export function useSetWantedStatus(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (s: "resolved" | "cancelled") => repo.setWantedStatus(postId, s),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["wanted"] }); void qc.invalidateQueries({ queryKey: keys.one(postId) }); },
  });
}
