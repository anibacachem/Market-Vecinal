"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@/lib/i18n";

const ITEMS = [
  { href: "/", label: "nav.summary" },
  { href: "/reports", label: "nav.reports" },
  { href: "/communities", label: "nav.communities" },
  { href: "/audit", label: "nav.audit" },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav aria-label={t("nav.main")}>
      <ul className="flex flex-wrap gap-1">
        {ITEMS.map((i) => {
          const active = i.href === "/" ? path === "/" : path.startsWith(i.href);
          return (
            <li key={i.href}>
              <Link href={i.href} aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold ${active ? "bg-superficie-suave text-primario-oscuro" : "text-texto-suave hover:bg-superficie"}`}>
                {t(i.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
