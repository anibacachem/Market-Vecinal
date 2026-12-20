import { z } from "zod";

const listingSnapshot = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  type: z.string().optional(),
  status: z.string().optional(),
}).loose();

const userSnapshot = z.object({ display_name: z.string().optional() }).loose();

const contextMessage = z.object({
  id: z.union([z.number(), z.string()]).optional(),
  sender: z.string().nullable().optional(),
  kind: z.string().optional(),
  body: z.string().optional(),
  at: z.string().optional(),
});
const messageSnapshot = z.object({ context: z.array(contextMessage).default([]) });

export type SnapshotView =
  | { kind: "listing"; title: string; description: string; type: string; status: string }
  | { kind: "user"; displayName: string }
  | { kind: "message"; messages: z.infer<typeof contextMessage>[] }
  | { kind: "empty" };

/** Interpreta el jsonb `snapshot` según el tipo de objetivo. Nunca lanza: evidencia ilegible = vacía. */
export function parseSnapshot(targetType: "listing" | "user" | "message", raw: unknown): SnapshotView {
  if (!raw || typeof raw !== "object" || Object.keys(raw as object).length === 0) return { kind: "empty" };
  if (targetType === "listing") {
    const r = listingSnapshot.safeParse(raw);
    if (!r.success) return { kind: "empty" };
    return { kind: "listing", title: r.data.title ?? "", description: r.data.description ?? "", type: r.data.type ?? "", status: r.data.status ?? "" };
  }
  if (targetType === "user") {
    const r = userSnapshot.safeParse(raw);
    return r.success ? { kind: "user", displayName: r.data.display_name ?? "" } : { kind: "empty" };
  }
  const r = messageSnapshot.safeParse(raw);
  return r.success ? { kind: "message", messages: r.data.context } : { kind: "empty" };
}
