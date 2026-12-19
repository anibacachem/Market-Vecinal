/** Reglas de dominio de membresías. Espejo de lo que impone la base de datos (la BD manda). */
export const MEMBERSHIP_STATUSES = ["pending", "active", "rejected", "suspended", "revoked", "expired"] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export const MEMBERSHIP_ROLES = ["member", "leader", "admin"] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const COMMUNITY_TYPES = [
  "building", "condominium", "tower", "village", "neighborhood", "residential_complex", "other",
] as const;
export type CommunityType = (typeof COMMUNITY_TYPES)[number];

/** Transiciones permitidas de estado (para mostrar/ocultar acciones en la UI). */
const TRANSITIONS: Record<MembershipStatus, readonly MembershipStatus[]> = {
  pending: ["active", "rejected", "expired"],
  active: ["suspended", "revoked", "expired"],
  suspended: ["active", "revoked"],
  rejected: [],
  revoked: [],
  expired: ["pending", "active"],
};

export function canTransition(from: MembershipStatus, to: MembershipStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Solo una membresía activa da acceso a los datos de la comunidad. */
export function grantsAccess(status: MembershipStatus): boolean {
  return status === "active";
}

export function canManageMembers(role: MembershipRole): boolean {
  return role === "leader" || role === "admin";
}

/** Un líder solo puede revocar miembros comunes; un admin, a cualquiera salvo a sí mismo. */
export function canRevoke(actor: MembershipRole, target: MembershipRole): boolean {
  if (actor === "admin") return true;
  if (actor === "leader") return target === "member";
  return false;
}
