import { describe, expect, it, vi } from "vitest";

vi.mock("@/services/supabase", () => ({ supabase: {} }));

import { joinErrorMessage } from "./errors";
import { BackendFailure } from "./repository";

const dict: Record<string, string> = { "join.errors.too_many_attempts": "MUCHOS", "join.errors.default": "DEF" };
const t = ((key: string, opts?: { defaultValue?: string }) => dict[key] ?? opts?.defaultValue ?? key) as never;

describe("joinErrorMessage", () => {
  it("usa la clave del código de error", () => {
    expect(joinErrorMessage(new BackendFailure("too_many_attempts"), t)).toBe("MUCHOS");
  });
  it("cae al mensaje por defecto con errores desconocidos", () => {
    expect(joinErrorMessage(new Error("x"), t)).toBe("DEF");
  });
});
