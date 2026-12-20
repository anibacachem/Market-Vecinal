import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth/SessionProvider";
import { getPrefs, listNotifications, markNotificationsRead, savePrefs, type NotificationPrefs } from "./repository";

const keys = { list: ["notifications"] as const, prefs: ["notification-prefs"] as const };

export function useNotifications() {
  const { session } = useSession();
  return useQuery({ queryKey: keys.list, queryFn: listNotifications, enabled: !!session, refetchInterval: 30_000 });
}

export function useUnreadCount(): number {
  const { data = [] } = useNotifications();
  return data.filter((n) => !n.read_at).length;
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id?: number) => markNotificationsRead(id), onSuccess: () => qc.invalidateQueries({ queryKey: keys.list }) });
}

export function usePrefs() {
  const { session } = useSession();
  return useQuery({ queryKey: keys.prefs, queryFn: getPrefs, enabled: !!session });
}

export function useSavePrefs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: NotificationPrefs) => savePrefs(p),
    onMutate: async (p) => { qc.setQueryData(keys.prefs, p); },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.prefs }),
  });
}
