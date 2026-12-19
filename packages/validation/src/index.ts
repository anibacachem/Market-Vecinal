import { z } from "zod";

/** Normaliza un código de invitación igual que la BD: mayúsculas y solo letras/dígitos. */
export function normalizeInviteCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Formato visible XXXX-XXXX-XXXX. */
export function formatInviteCode(input: string): string {
  const n = normalizeInviteCode(input).slice(0, 12);
  return n.replace(/(.{4})(?=.)/g, "$1-");
}

export const inviteCodeSchema = z
  .string()
  .transform(normalizeInviteCode)
  .pipe(z.string().length(12, "El código tiene 12 caracteres"));

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Correo inválido"));

export const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{6,8}$/, "El código tiene entre 6 y 8 dígitos");

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Mínimo 2 caracteres")
  .max(60, "Máximo 60 caracteres");

export * from "./communities";
export * from "./listings";
export * from "./chat";
