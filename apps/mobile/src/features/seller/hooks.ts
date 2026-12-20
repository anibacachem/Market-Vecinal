import { useQuery } from "@tanstack/react-query";
import { useRatingSummary } from "@/features/chat/hooks";
import { getSellerName, listReviews } from "./repository";

export function useSellerProfile(id: string) {
  const name = useQuery({ queryKey: ["seller-name", id], queryFn: () => getSellerName(id), enabled: !!id });
  const rating = useRatingSummary(id);
  const reviews = useQuery({ queryKey: ["seller-reviews", id], queryFn: () => listReviews(id), enabled: !!id });
  return { name, rating, reviews };
}
