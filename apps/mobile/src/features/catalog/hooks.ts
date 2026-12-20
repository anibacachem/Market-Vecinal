import type { ListingStatus } from "@nuva/domain";
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSession } from "@/features/auth/SessionProvider";
import { useActiveMembership } from "@/features/communities/useActiveMembership";
import * as repo from "./repository";

const keys = {
  categories: ["categories"] as const,
  feed: (p: object) => ["feed", p] as const,
  listing: (id: string) => ["listing", id] as const,
  mine: ["my-listings"] as const,
  favoriteIds: ["favorite-ids"] as const,
  favorites: ["favorites"] as const,
  signed: (paths: string[]) => ["signed", ...paths] as const,
  profile: ["profile"] as const,
};

export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export const useCategories = () => useQuery({ queryKey: keys.categories, queryFn: () => repo.listCategories(), staleTime: 3600_000 });

export function useFeed(filters: Omit<repo.SearchParams, "communityId" | "cursor">) {
  const { membership } = useActiveMembership();
  const communityId = membership?.community?.id ?? "";
  return useInfiniteQuery({
    queryKey: keys.feed({ communityId, ...filters }),
    enabled: !!communityId,
    initialPageParam: null as repo.SearchCursor | null,
    queryFn: ({ pageParam }) => repo.searchListings({ ...filters, communityId, cursor: pageParam }),
    getNextPageParam: (last) => last.next,
    placeholderData: keepPreviousData,
  });
}

export const useListing = (id: string) => useQuery({ queryKey: keys.listing(id), queryFn: () => repo.getListing(id), enabled: !!id });

export function useListingsByAuthor(authorId: string) {
  const { membership } = useActiveMembership();
  const communityId = membership?.community?.id;
  return useQuery({ queryKey: ["by-author", authorId, communityId], enabled: !!authorId && !!communityId, queryFn: () => repo.listActiveByAuthor(authorId, communityId!) });
}

export function useMyListings() {
  const { session } = useSession();
  const { membership } = useActiveMembership();
  const communityId = membership?.community?.id;
  return useQuery({
    queryKey: [...keys.mine, communityId],
    enabled: !!session && !!communityId,
    queryFn: () => repo.listMyListings(session!.user.id, communityId!),
  });
}

export function useSignedUrls(paths: string[]) {
  const sorted = [...new Set(paths)].sort();
  return useQuery({
    queryKey: keys.signed(sorted),
    enabled: sorted.length > 0,
    queryFn: () => repo.signedUrls(sorted),
    staleTime: 600_000,
    gcTime: 840_000,
  });
}

export const useFavoriteIds = () => useQuery({ queryKey: keys.favoriteIds, queryFn: repo.listFavoriteIds });
export const useFavoriteListings = () => useQuery({ queryKey: keys.favorites, queryFn: repo.listFavoriteListings });

export function useToggleFavorite() {
  const qc = useQueryClient();
  const { session } = useSession();
  return useMutation({
    mutationFn: async (v: { listingId: string; communityId: string; on: boolean }) => {
      const uid = session!.user.id;
      return v.on ? repo.addFavorite(uid, v.listingId, v.communityId) : repo.removeFavorite(uid, v.listingId);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.favoriteIds });
      void qc.invalidateQueries({ queryKey: keys.favorites });
    },
  });
}

/** Invalida todo lo que depende de una publicación. */
function useInvalidateListings() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["feed"] });
    void qc.invalidateQueries({ queryKey: ["listing"] });
    void qc.invalidateQueries({ queryKey: keys.mine });
    void qc.invalidateQueries({ queryKey: keys.favorites });
  };
}

export function useSetStatus() {
  const inv = useInvalidateListings();
  return useMutation({ mutationFn: (v: { id: string; status: ListingStatus }) => repo.setListingStatus(v.id, v.status), onSuccess: inv });
}
export function useRenew() {
  const inv = useInvalidateListings();
  return useMutation({ mutationFn: (id: string) => repo.renewListing(id), onSuccess: inv });
}
export function useAvailableToday() {
  const inv = useInvalidateListings();
  return useMutation({ mutationFn: (v: { id: string; on: boolean }) => repo.setAvailableToday(v.id, v.on), onSuccess: inv });
}
export function useInvalidateAfterSave() {
  return useInvalidateListings();
}

export function useMyProfile() {
  const { session } = useSession();
  return useQuery({ queryKey: keys.profile, enabled: !!session, queryFn: () => repo.getMyProfile(session!.user.id) });
}
export function useUpdateName() {
  const qc = useQueryClient();
  const { session } = useSession();
  return useMutation({
    mutationFn: (name: string) => repo.updateDisplayName(session!.user.id, name),
    onSuccess: () => void qc.invalidateQueries({ queryKey: keys.profile }),
  });
}
