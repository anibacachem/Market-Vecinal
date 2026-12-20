import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/login-form";
import { Card } from "@/components/ui";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("login.title") };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-superficie p-4">
      <Card className="w-full max-w-md">
        <p className="text-sm font-semibold text-primario">{t("app.name")}</p>
        <h1 className="mb-1 text-2xl font-bold">{t("login.title")}</h1>
        <p className="mb-6 text-sm text-texto-suave">{t("login.hint")}</p>
        <LoginForm />
      </Card>
    </main>
  );
}
