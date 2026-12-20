export type CommunityRole = "member" | "leader" | "admin";
export type MembershipRow = { community_id: string; role: CommunityRole; status: string };

export type Access = {
  isPlatformAdmin: boolean;
  /** Comunidades donde el usuario es líder/administrador con membresía activa. */
  moderatedCommunityIds: string[];
  /** Rol "principal" para mostrar en pantalla. */
  primaryRole: "platform" | "admin" | "leader" | null;
  hasAccess: boolean;
};

/** Deriva el acceso al panel. La seguridad real la impone RLS; esto solo decide qué mostrar. */
export function deriveAccess(isPlatformAdmin: boolean, memberships: MembershipRow[]): Access {
  const moderated = memberships.filter((m) => m.status === "active" && (m.role === "leader" || m.role === "admin"));
  const primaryRole = isPlatformAdmin
    ? "platform"
    : moderated.some((m) => m.role === "admin")
      ? "admin"
      : moderated.length > 0
        ? "leader"
        : null;
  return {
    isPlatformAdmin,
    moderatedCommunityIds: [...new Set(moderated.map((m) => m.community_id))],
    primaryRole,
    hasAccess: primaryRole !== null,
  };
}

/** Réplica de las reglas de revoke_membership solo para ocultar botones; el servidor decide. */
export function canRevokeMember(args: {
  isPlatformAdmin: boolean; actorRole: CommunityRole | null; targetRole: CommunityRole; isSelf: boolean;
}): boolean {
  if (args.isPlatformAdmin) return true;
  if (args.isSelf) return false;
  if (args.actorRole === "admin") return true;
  return args.actorRole === "leader" && args.targetRole === "member";
}
