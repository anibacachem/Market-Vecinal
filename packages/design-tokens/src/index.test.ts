import { describe, expect, it } from "vitest";
import { darkTheme, lightTheme } from "./index";

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

describe("contraste WCAG AA (≥ 4.5:1 en texto)", () => {
  for (const [name, t] of [["claro", lightTheme], ["oscuro", darkTheme]] as const) {
    it(`tema ${name}`, () => {
      expect(contrast(t.textPrimary, t.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.textPrimary, t.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.textSecondary, t.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.onPrimary, t.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.error, t.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.success, t.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.warning, t.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.info, t.surface)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
