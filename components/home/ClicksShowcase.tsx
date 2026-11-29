import Link from "next/link";
import { SmartImage } from "@/components/ui/SmartImage";
import { Reveal } from "@/components/home/Reveal";
import type { HomeClick } from "@/lib/home-data-server";

/**
 * Real traveller photos from Clicks, in the Clicks coral theme. Shows a
 * staggered masonry-ish strip; hidden by the caller when there are fewer
 * than 4 photo Clicks.
 */
export function ClicksShowcase({ clicks }: { clicks: HomeClick[] }) {
  return (
    <section className="relative overflow-hidden bg-clicks-background py-20">
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-clicks-highlight/40 blur-3xl" />
      <div className="relative mx-auto max-w-(--section-max-width) px-5 sm:px-8">
        <Reveal className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-[600px]">
            <p className="mb-2 text-[12px] font-bold tracking-[0.14em] text-clicks-primary uppercase">Clicks · travel stories</p>
            <h2 className="font-display text-[30px] leading-[1.1] font-bold tracking-tight text-clicks-text sm:text-[38px]">
              Straight from the people who went
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[oklch(45%_0.03_40)]">
              Real photos and stories shared by GoTogether travellers. Get inspired, then go make your own.
            </p>
          </div>
          <div className="flex flex-none gap-3">
            <Link
              href="/clicks"
              className="rounded-full bg-clicks-primary px-5 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-clicks-primary-dark"
            >
              Explore Clicks
            </Link>
            <Link
              href="/clicks/create"
              className="rounded-full border border-clicks-primary/40 bg-white px-5 py-2.5 text-[13.5px] font-bold text-clicks-primary-dark hover:border-clicks-primary"
            >
              Share yours
            </Link>
          </div>
        </Reveal>

        <div className="no-scrollbar -mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:px-8">
          {clicks.map((c, i) => (
            <Reveal key={c.id} delay={i * 60} className={`flex-none snap-start ${i % 2 === 1 ? "md:mt-10" : ""}`}>
              <Link
                href={`/clicks/${c.id}`}
                className="group relative block h-[340px] w-[240px] overflow-hidden rounded-[22px] bg-white shadow-[0_16px_32px_-18px_oklch(40%_0.1_30/0.5)] ring-1 ring-clicks-highlight/40"
              >
                <SmartImage
                  src={c.imageUrl}
                  alt={c.title}
                  fill
                  sizes="240px"
                  className="object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,oklch(15%_0.03_30/0.85)_100%)]" />
                <div className="absolute right-3.5 bottom-3.5 left-3.5 text-white">
                  {c.destination && <p className="mb-1 text-[11px] font-semibold text-white/80">📍 {c.destination}</p>}
                  <h3 className="line-clamp-2 font-display text-[15.5px] leading-snug font-bold">{c.title}</h3>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="relative h-6 w-6 overflow-hidden rounded-full bg-white/30 ring-1 ring-white/60">
                      {c.authorAvatarUrl ? (
                        <SmartImage src={c.authorAvatarUrl} alt="" fill sizes="24px" className="object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-[10px] font-bold">
                          {c.authorName.slice(0, 1)}
                        </span>
                      )}
                    </span>
                    <span className="truncate text-[12px] text-white/90">{c.authorName}</span>
                  </div>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
