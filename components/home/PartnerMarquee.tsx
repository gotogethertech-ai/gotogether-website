import Link from "next/link";
import type { HomeCompany } from "@/lib/home-data-server";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const HUES = [255, 185, 45, 145, 300, 20];

/**
 * Sideways-scrolling strip of verified partner travel companies. Pauses on
 * hover; static under reduced motion. Caller hides it below 3 companies.
 */
export function PartnerMarquee({ companies }: { companies: HomeCompany[] }) {
  // Repeat so one copy is always wider than the viewport, then duplicate
  // once more for the seamless -50% loop.
  const base = companies.length < 6 ? [...companies, ...companies, ...companies] : companies;
  const loop = [...base, ...base];
  return (
    <section aria-label="Verified travel partners" className="border-y border-border bg-surface py-7">
      <div className="mx-auto mb-4 max-w-(--section-max-width) px-5 text-center text-[12px] font-bold tracking-[0.14em] text-text-muted uppercase sm:px-8">
        Trips by verified travel companies
      </div>
      <div className="marquee relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
        <ul className="marquee-track flex w-max gap-4">
          {loop.map((c, i) => {
            const hue = HUES[c.name.length % HUES.length];
            return (
              <li key={`${c.id}-${i}`} aria-hidden={i >= base.length ? true : undefined}>
                <Link
                  href={`/travel-companies/${c.slug}`}
                  tabIndex={i >= base.length ? -1 : undefined}
                  className="flex items-center gap-2.5 rounded-full border border-border bg-surface-alt py-2 pr-5 pl-2 transition-colors hover:border-primary/40 hover:bg-white"
                >
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-white"
                    style={{ background: `oklch(60% 0.14 ${hue})` }}
                  >
                    {initials(c.name)}
                  </span>
                  <span className="text-[13.5px] font-semibold whitespace-nowrap text-text-secondary">{c.name}</span>
                  <span className="text-[11px] font-bold text-trust-fg">✓</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
