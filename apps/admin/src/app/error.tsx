"use client";

import { Button, Card } from "@/components/ui";
import { t } from "@/lib/i18n";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md p-8">
      <Card>
        <h1 className="mb-2 text-xl font-bold">{t("state.errorTitle")}</h1>
        <p className="mb-4 text-sm text-texto-suave">{t("state.errorBody")}</p>
        <Button onClick={reset}>{t("state.retry")}</Button>
      </Card>
    </main>
  );
}
