import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: { default: `${t("app.name")} · ${t("app.subtitle")}`, template: `%s · ${t("app.name")}` },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CL">
      <body>{children}</body>
    </html>
  );
}
