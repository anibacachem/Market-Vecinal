import type { PaymentMethod } from "@nuva/domain";
import type { MessageRow } from "@nuva/validation";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useSession } from "@/features/auth/SessionProvider";
import * as repo from "./repository";

const k = {
  inbox: ["conversations"] as const,
  messages: (id: string) => ["messages", id] as const,
  conv: (id: string) => ["conversation", id] as const,
  orders: (id: string) => ["orders", id] as const,
  myOrders: ["my-orders"] as const,
  rated: ["rated"] as const,
  summary: (id: string) => ["rating-summary", id] as const,
  blocks: ["blocks"] as const,
};

export const useInbox = () => useQuery({ queryKey: k.inbox, queryFn: repo.listConversations, refetchInterval: 30_000 });
export const useConversation = (id: string) => useQuery({ queryKey: k.conv(id), queryFn: () => repo.getConversation(id) });
export const useConversationOrders = (id: string) => useQuery({ queryKey: k.orders(id), queryFn: () => repo.listOrdersForConversation(id) });
export const useMyOrders = () => useQuery({ queryKey: k.myOrders, queryFn: repo.listMyOrders });
export const useRatingSummary = (userId: string) => useQuery({ queryKey: k.summary(userId), queryFn: () => repo.ratingSummary(userId), enabled: !!userId });
export const useBlocks = () => useQuery({ queryKey: k.blocks, queryFn: repo.listMyBlocks });
export function useRatedOrders() {
  const { session } = useSession();
  return useQuery({ queryKey: k.rated, enabled: !!session, queryFn: () => repo.myRatedOrderIds(session!.user.id) });
}

/** Mensajes con paginación hacia atrás + tiempo real. `data` queda ordenado del más nuevo al más antiguo. */
export function useMessages(conversationId: string) {
  const qc = useQueryClient();
  const q = useInfiniteQuery({
    queryKey: k.messages(conversationId),
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => repo.listMessages(conversationId, pageParam),
    getNextPageParam: (last) => (last.length === repo.PAGE ? last[last.length - 1]?.id : undefined),
  });

  useEffect(() => {
    const off = repo.subscribeToMessages(conversationId, (m) => {
      qc.setQueryData<{ pages: MessageRow[][]; pageParams: unknown[] }>(k.messages(conversationId), (old) => {
        if (!old) return old;
        if (old.pages.some((p) => p.some((x) => x.id === m.id))) return old;
        return { ...old, pages: [[m, ...(old.pages[0] ?? [])], ...old.pages.slice(1)] };
      });
      void qc.invalidateQueries({ queryKey: k.inbox });
      if (m.kind === "system") {
        void qc.invalidateQueries({ queryKey: k.orders(conversationId) });
        void qc.invalidateQueries({ queryKey: k.myOrders });
      }
    });
    return off;
  }, [conversationId, qc]);

  // Marcar como leída al abrir y cada vez que llega algo nuevo.
  const newest = q.data?.pages[0]?.[0]?.id;
  useEffect(() => {
    if (newest === undefined) return;
    void repo.markRead(conversationId).then(() => qc.invalidateQueries({ queryKey: k.inbox })).catch(() => undefined);
  }, [conversationId, newest, qc]);

  return { ...q, messages: q.data?.pages.flat() ?? [] };
}

export function useSendMessage(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => repo.sendMessage(conversationId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: k.messages(conversationId) });
      void qc.invalidateQueries({ queryKey: k.inbox });
    },
  });
}

export function useStartConversation() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: repo.startConversation, onSuccess: () => void qc.invalidateQueries({ queryKey: k.inbox }) });
}

function useOrderRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: k.myOrders });
    void qc.invalidateQueries({ queryKey: ["messages"] });
    void qc.invalidateQueries({ queryKey: k.inbox });
    void qc.invalidateQueries({ queryKey: ["feed"] });
    void qc.invalidateQueries({ queryKey: ["listing"] });
    void qc.invalidateQueries({ queryKey: ["my-listings"] });
    void qc.invalidateQueries({ queryKey: k.rated });
    void qc.invalidateQueries({ queryKey: ["rating-summary"] });
  };
}

export function useRequestOrder() {
  const done = useOrderRefresh();
  return useMutation({
    mutationFn: (v: { listingId: string; quantity: number; payment: PaymentMethod; note?: string }) =>
      repo.requestOrder(v.listingId, v.quantity, v.payment, v.note),
    onSuccess: done,
  });
}
export function useOrderAction() {
  const done = useOrderRefresh();
  return useMutation({
    mutationFn: (v: { id: string; action: "accept" | "decline" | "cancel" | "deliver" | "confirm" }) => {
      switch (v.action) {
        case "accept": return repo.acceptOrder(v.id);
        case "decline": return repo.declineOrder(v.id);
        case "cancel": return repo.cancelOrder(v.id);
        case "deliver": return repo.markDelivered(v.id);
        case "confirm": return repo.confirmReceived(v.id);
      }
    },
    onSuccess: done,
  });
}
export function useRateOrder() {
  const done = useOrderRefresh();
  return useMutation({ mutationFn: (v: { id: string; score: number; comment?: string }) => repo.rateOrder(v.id, v.score, v.comment), onSuccess: done });
}

export function useBlockToggle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { userId: string; block: boolean }) => (v.block ? repo.blockUser(v.userId) : repo.unblockUser(v.userId)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: k.blocks });
      void qc.invalidateQueries({ queryKey: ["feed"] });
      void qc.invalidateQueries({ queryKey: k.inbox });
    },
  });
}
