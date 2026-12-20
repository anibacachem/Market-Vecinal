import type { Metadata } from "next";
import { getSession } from "@/lib/session";
import { signOut } from "@/features/auth/actions";
import { Button, Card } from "@/components/ui";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("noAccess.title") };

export default async function NoAccessPage() {
  await getSession();
  return (
    <main className="flex min-h-screen items-center justify-center bg-superficie p-4">
      <Card className="w-full max-w-md">
        <h1 className="mb-2 text-2xl font-bold">{t("noAccess.title")}</h1>
        <p className="mb-6 text-sm text-texto-suave">{t("noAccess.body")}</p>
        <form action={signOut}><Button type="submit" variant="secondary">{t("nav.signOut")}</Button></form>
      </Card>
    </main>
  );
}
