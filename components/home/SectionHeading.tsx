import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal } from "@/components/home/Reveal";

export function SectionHeading({
  eyebrow,
  title,
  body,
  action,
  tone = "light",
  align = "left",
}: {
  eyebrow: string;
  title: ReactNode;
  body?: ReactNode;
  action?: { href: string; label: string };
  tone?: "light" | "dark";
  align?: "left" | "center";
}) {
  const dark = tone === "dark";
  return (
    <Reveal
      className={`mb-8 flex flex-col gap-3 ${
        align === "center" ? "items-center text-center" : "sm:flex-row sm:items-end sm:justify-between"
      }`}
    >
      <div className={align === "center" ? "max-w-[640px]" : "max-w-[620px]"}>
        <p className={`mb-2 text-[12px] font-bold tracking-[0.14em] uppercase ${dark ? "text-[oklch(82%_0.12_70)]" : "text-primary"}`}>
          {eyebrow}
        </p>
        <h2 className={`font-display text-[30px] leading-[1.1] font-bold tracking-tight sm:text-[38px] ${dark ? "text-white" : ""}`}>
          {title}
        </h2>
        {body && (
          <p className={`mt-3 text-[15px] leading-relaxed ${dark ? "text-white/75" : "text-text-tertiary"}`}>{body}</p>
        )}
      </div>
      {action && (
        <Link
          href={action.href}
          className={`group inline-flex flex-none items-center gap-1.5 text-[14px] font-semibold ${
            dark ? "text-white/90 hover:text-white" : "text-text-secondary hover:text-primary"
          }`}
        >
          {action.label}
          <span className="transition-transform group-hover:translate-x-1">&rarr;</span>
        </Link>
      )}
    </Reveal>
  );
}
