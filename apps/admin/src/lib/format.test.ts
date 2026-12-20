import { describe, expect, it } from "vitest";
import { formatAge, formatDateTime } from "./format";

describe("format", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  it("antigüedad en horas y días", () => {
    expect(formatAge("2026-12-20T09:00:00Z", now)).toContain("3");
    expect(formatAge("2026-12-15T12:00:00Z", now)).toContain("5");
  });
  it("fecha inválida o nula", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime("nope")).toBe("—");
  });
  it("formatea en zona de Santiago", () => {
    expect(formatDateTime("2026-12-20T12:00:00Z")).toMatch(/2026/);
  });
});
