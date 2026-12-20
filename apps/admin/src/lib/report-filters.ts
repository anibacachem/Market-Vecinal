import { z } from "zod";

export const PAGE_SIZE = 25;

const emptyToUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);

export const reportFiltersSchema = z.object({
  status: z.preprocess(emptyToUndefined, z.enum(["open", "resolved", "dismissed", "all"]).default("open")),
  target: z.preprocess(emptyToUndefined, z.enum(["listing", "user", "message"]).optional()),
  community: z.preprocess(emptyToUndefined, z.uuid().optional()),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(10000).default(1)),
});

export type ReportFilters = z.infer<typeof reportFiltersSchema>;

/** Lee filtros desde searchParams; valores inválidos caen en el valor por defecto. */
export function parseReportFilters(raw: Record<string, string | string[] | undefined>): ReportFilters {
  const flat = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const parsed = reportFiltersSchema.safeParse(flat);
  if (parsed.success) return parsed.data;
  // Si algún campo es inválido, se descarta solo ese campo.
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(reportFiltersSchema.shape) as (keyof ReportFilters)[]) {
    const one = reportFiltersSchema.shape[key].safeParse(flat[key]);
    if (one.success) out[key] = one.data;
  }
  return reportFiltersSchema.parse(out);
}

/** Estados de BD que corresponden a cada filtro visible. */
export function statusesFor(filter: ReportFilters["status"]): string[] | null {
  switch (filter) {
    case "open": return ["open", "reviewing"];
    case "resolved": return ["actioned"];
    case "dismissed": return ["dismissed"];
    default: return null;
  }
}

export function toQueryString(filters: Partial<ReportFilters>): string {
  const p = new URLSearchParams();
  if (filters.status && filters.status !== "open") p.set("status", filters.status);
  if (filters.target) p.set("target", filters.target);
  if (filters.community) p.set("community", filters.community);
  if (filters.page && filters.page > 1) p.set("page", String(filters.page));
  const s = p.toString();
  return s ? `?${s}` : "";
}
