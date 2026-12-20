"use client";

import { useActionState } from "react";
import { signIn } from "./actions";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";
import { t } from "@/lib/i18n";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="space-y-4" noValidate>
      {state && !state.ok ? <Alert tone="error">{state.message}</Alert> : null}
      <div>
        <label htmlFor="email" className={labelClass}>{t("login.email")}</label>
        <input id="email" name="email" type="email" autoComplete="username" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className={labelClass}>{t("login.password")}</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </div>
      <Button type="submit" disabled={pending} className="w-full">{pending ? t("common.loading") : t("login.submit")}</Button>
    </form>
  );
}
