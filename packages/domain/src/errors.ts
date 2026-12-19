/** Códigos de error de negocio devueltos por el backend (RPC de Supabase). */
export const BACKEND_ERRORS = [
  "not_authenticated", "forbidden", "invalid_invite", "membership_blocked",
  "too_many_attempts", "invalid_state", "not_found", "cannot_decide_own", "use_leave_community",
] as const;
export type BackendError = (typeof BACKEND_ERRORS)[number];

export function isBackendError(value: unknown): value is BackendError {
  return typeof value === "string" && (BACKEND_ERRORS as readonly string[]).includes(value);
}

/** Extrae el código de error de un mensaje de Postgres/PostgREST ("... forbidden ..."). */
export function parseBackendError(message: string | null | undefined): BackendError | null {
  if (!message) return null;
  return BACKEND_ERRORS.find((code) => message.includes(code)) ?? null;
}
