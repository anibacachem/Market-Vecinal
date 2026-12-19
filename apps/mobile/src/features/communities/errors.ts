import type { TFunction } from "i18next";
import { BackendFailure } from "./repository";

export function joinErrorMessage(error: unknown, t: TFunction): string {
  const code = error instanceof BackendFailure ? error.code : "default";
  const key = `join.errors.${code}`;
  return t(key, { defaultValue: t("join.errors.default") });
}
