type Data = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : undefined);

/** Ruta a abrir al tocar un aviso (o una notificación push). */
export function routeForNotification(kind: string, data: Data): { pathname: string; params?: Record<string, string> } | null {
  const conv = str(data.conversation_id);
  if ((kind === "message" || kind === "order") && conv) return { pathname: "/chat/[id]", params: { id: conv } };
  const post = str(data.post_id);
  if (kind === "wanted_response" && post) return { pathname: "/wanted/[id]", params: { id: post } };
  const listing = str(data.listing_id);
  if (kind === "favorite_available" && listing) return { pathname: "/listing/[id]", params: { id: listing } };
  return null;
}
