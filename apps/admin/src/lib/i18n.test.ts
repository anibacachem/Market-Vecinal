import { describe, expect, it } from "vitest";
import { t } from "./i18n";

describe("t", () => {
  it("resuelve rutas anidadas", () => expect(t("reports.status.open")).toBe("Abierto"));
  it("interpola parámetros", () => expect(t("common.page", { page: 3 })).toBe("Página 3"));
  it("devuelve la ruta si no existe", () => expect(t("no.existe")).toBe("no.existe"));
});
