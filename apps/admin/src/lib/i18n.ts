import { esCL } from "@/messages/es-CL";

type Params = Record<string, string | number>;

/** Busca un texto por ruta con puntos ("reports.status.open"). Si no existe, devuelve la ruta. */
export function t(path: string, params?: Params): string {
  let node: unknown = esCL;
  for (const key of path.split(".")) {
    if (node && typeof node === "object" && key in node) node = (node as Record<string, unknown>)[key];
    else return path;
  }
  if (typeof node !== "string") return path;
  return params ? node.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`)) : node;
}
