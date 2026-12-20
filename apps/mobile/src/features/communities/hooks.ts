import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createInvite, decideMembership, leaveCommunity, listCommunityMembers, listMyMemberships, redeemInvite, revokeMembership } from "./repository";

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

const membersKey = (c: string) => ["community-members", c] as const;

export function useCommunityMembers(communityId: string) {
  return useQuery({ queryKey: membersKey(communityId), queryFn: () => listCommunityMembers(communityId), enabled: !!communityId });
}

export function useDecideMembership(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) => decideMembership(id, approve),
    onSuccess: () => qc.invalidateQueries({ queryKey: membersKey(communityId) }),
  });
}

export function useRevokeMembership(communityId: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: revokeMembership, onSuccess: () => qc.invalidateQueries({ queryKey: membersKey(communityId) }) });
}

export const useCreateInvite = () => useMutation({ mutationFn: createInvite });
