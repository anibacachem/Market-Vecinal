import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

export function Button({ variant = "primary", className, ...rest }: ComponentProps<"button"> & { variant?: "primary" | "secondary" | "danger" }) {
  const styles = {
    primary: "bg-primario text-white hover:bg-primario-oscuro",
    secondary: "bg-white text-primario border border-primario hover:bg-superficie-suave",
    danger: "bg-peligro text-white hover:opacity-90",
  }[variant];
  return (
    <button
      {...rest}
      className={cx("inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50", styles, className)}
    />
  );
}

export function LinkButton({ href, children, variant = "secondary" }: { href: string; children: ReactNode; variant?: "primary" | "secondary" }) {
  const styles = variant === "primary" ? "bg-primario text-white hover:bg-primario-oscuro" : "border border-primario bg-white text-primario hover:bg-superficie-suave";
  return <Link href={href} className={cx("inline-flex min-h-11 items-center rounded-xl px-4 py-2 text-sm font-semibold", styles)}>{children}</Link>;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("rounded-2xl border border-borde bg-white p-5 shadow-sm", className)}>{children}</section>;
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight text-texto">{children}</h1>
      {sub ? <p className="mt-1 text-sm text-texto-suave">{sub}</p> : null}
    </header>
  );
}

type Tone = "neutral" | "success" | "warning" | "danger" | "info";
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  const tones: Record<Tone, string> = {
    neutral: "bg-superficie-suave text-texto",
    success: "bg-[#e3f4ea] text-[#1c5a37]",
    warning: "bg-[#fdf0d5] text-[#6e4400]",
    danger: "bg-[#fde8e6] text-[#8f1b11]",
    info: "bg-[#e4edf9] text-[#244a7b]",
  };
  return <span className={cx("inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone])}>{children}</span>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-borde bg-superficie p-8 text-center text-sm text-texto-suave">{children}</p>;
}

export function Alert({ tone, children }: { tone: "error" | "success" | "info"; children: ReactNode }) {
  const styles = { error: "border-peligro bg-[#fde8e6] text-[#8f1b11]", success: "border-exito bg-[#e3f4ea] text-[#1c5a37]", info: "border-info bg-[#e4edf9] text-[#244a7b]" }[tone];
  return <div role={tone === "error" ? "alert" : "status"} className={cx("rounded-xl border-l-4 px-4 py-3 text-sm", styles)}>{children}</div>;
}

export const inputClass = "mt-1 block w-full min-h-11 rounded-xl border border-borde bg-white px-3 py-2 text-sm text-texto";
export const labelClass = "block text-sm font-medium text-texto";

export function Table({ caption, head, children }: { caption: string; head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-borde bg-white">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-superficie-suave text-texto">
          <tr>{head.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-borde">{children}</tbody>
      </table>
    </div>
  );
}
