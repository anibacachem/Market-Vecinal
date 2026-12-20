export const MODERATION_ACTIONS = ["dismiss", "warn", "remove_listing", "revoke_member"] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

/** Acciones destructivas: exigen nota y confirmación explícita (el servidor además verifica permisos). */
export function isDestructive(action: ModerationAction): boolean {
  return action === "remove_listing" || action === "revoke_member";
}

export function noteIsRequired(action: ModerationAction): boolean {
  return isDestructive(action);
}

/** Acciones aplicables según el tipo de objetivo del reporte. */
export function availableActions(targetType: "listing" | "user" | "message", hasTargetUser: boolean): ModerationAction[] {
  return MODERATION_ACTIONS.filter((a) => {
    if (a === "remove_listing") return targetType === "listing";
    if (a === "revoke_member") return hasTargetUser;
    return true;
  });
}

export type ResolveInput = { action: ModerationAction; note: string; confirmed: boolean };

/** Devuelve una clave de error de mensajes o null si la entrada es válida. */
export function validateResolve(input: ResolveInput): "common.noteRequired" | "moderation.confirmDestructive" | null {
  if (noteIsRequired(input.action) && input.note.trim().length === 0) return "common.noteRequired";
  if (isDestructive(input.action) && !input.confirmed) return "moderation.confirmDestructive";
  return null;
}
