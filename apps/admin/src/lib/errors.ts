import { esCL } from "@/messages/es-CL";

type ErrorKey = keyof typeof esCL.errors;

const KNOWN: ErrorKey[] = [
  "forbidden", "invalid_state", "not_found", "not_authenticated", "cannot_decide_own",
  "use_leave_community", "invalid_ttl", "invalid_max_uses", "rate_limited",
];

/** Traduce el mensaje de error de una función SQL (RAISE EXCEPTION 'codigo') a texto en español. */
export function translateServerError(error: { message?: string; code?: string } | null | undefined): string {
  if (!error) return esCL.errors.unknown;
  const msg = (error.message ?? "").toLowerCase();
  for (const key of KNOWN) if (msg.includes(key)) return esCL.errors[key];
  if (error.code === "42501") return esCL.errors.forbidden;
  if (error.code === "28000") return esCL.errors.not_authenticated;
  if (error.code === "P0002") return esCL.errors.not_found;
  return esCL.errors.unknown;
}
