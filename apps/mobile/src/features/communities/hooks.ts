import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leaveCommunity, listMyMemberships, redeemInvite } from "./repository";

export const membershipsKey = ["memberships"] as const;

export function useMemberships() {
  return useQuery({ queryKey: membershipsKey, queryFn: listMyMemberships });
}

export function useRedeemInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: redeemInvite,
    onSuccess: () => qc.invalidateQueries({ queryKey: membershipsKey }),
  });
}

export function useLeaveCommunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: leaveCommunity,
    onSuccess: () => qc.invalidateQueries({ queryKey: membershipsKey }),
  });
}
