import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth/SessionProvider";
import { acknowledgeNotice, listUnreadNotices } from "./repository";

const key = ["notices"] as const;

export function useNotices() {
  const { session } = useSession();
  return useQuery({ queryKey: key, queryFn: listUnreadNotices, enabled: !!session, refetchInterval: 60_000 });
}

export function useAcknowledgeNotice() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: acknowledgeNotice, onSuccess: () => qc.invalidateQueries({ queryKey: key }) });
}
