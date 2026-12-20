const TZ = "America/Santiago";

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short", timeZone: TZ }).format(d);
}

/** "hace 3 días", "hace 5 horas"… para ordenar por antigüedad de un vistazo. */
export function formatAge(iso: string, now: Date = new Date()): string {
  const diffMs = now.getTime() - new Date(iso).getTime();
  const rtf = new Intl.RelativeTimeFormat("es-CL", { numeric: "auto" });
  const mins = Math.round(diffMs / 60000);
  if (mins < 60) return rtf.format(-Math.max(mins, 0), "minute");
  const hours = Math.round(mins / 60);
  if (hours < 48) return rtf.format(-hours, "hour");
  return rtf.format(-Math.round(hours / 24), "day");
}
