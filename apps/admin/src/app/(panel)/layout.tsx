import type { ReactNode } from "react";
import { requireAccess } from "@/lib/session";
import { NavLinks } from "@/components/nav-links";
import { signOut } from "@/features/auth/actions";
import { Button } from "@/components/ui";
import { t } from "@/lib/i18n";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const session = await requireAccess();
  return (
    <div className="min-h-screen bg-superficie">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-3">{t("app.skip")}</a>
      <header className="border-b border-borde bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="text-lg font-bold text-primario">{t("app.name")}</span>
          <NavLinks />
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-texto-suave">{session.displayName || session.email}{session.access.primaryRole ? ` · ${t(`roles.${session.access.primaryRole}`)}` : ""}</span>
            <form action={signOut}><Button type="submit" variant="secondary">{t("nav.signOut")}</Button></form>
          </div>
        </div>
      </header>
      <main id="contenido" className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
