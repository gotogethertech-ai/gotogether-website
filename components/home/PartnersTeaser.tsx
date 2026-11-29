import Link from "next/link";
import { SmartImage } from "@/components/ui/SmartImage";
import { Reveal } from "@/components/home/Reveal";
import { Carousel } from "@/components/home/Carousel";
import { PlanCard } from "@/components/partners/PlanCard";
import { PHOTOS } from "@/lib/stock-photos";
import type { BrowsePlanRow } from "@/lib/travel-plans";

/**
 * Homepage "Find travel partners" moment. Shows real open plans when there
 * are some; otherwise a photo-led explainer inviting the first posts.
 */
export function PartnersTeaser({ plans }: { plans: BrowsePlanRow[] }) {
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(180deg,oklch(97%_0.02_255),oklch(99%_0.005_255))] py-20">
      <div className="mx-auto max-w-(--section-max-width) px-5 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr]">
          <Reveal>
            <p className="mb-2 text-[12px] font-bold tracking-[0.14em] text-primary uppercase">Find travel partners</p>
            <h2 className="font-display text-[30px] leading-[1.1] font-bold tracking-tight sm:text-[40px]">
              Friends busy? Don&apos;t cancel the trip.
            </h2>
            <p className="mt-4 max-w-[520px] text-[15.5px] leading-relaxed text-text-tertiary">
              Tell us where you want to go and roughly when. We&apos;ll show you travellers heading the same way
              around the same dates &mdash; filter by travel style, age and gender, then follow or message them to
              plan together.
            </p>
            <ul className="mt-6 space-y-2.5 text-[14px] font-medium text-text-secondary">
              <li className="flex items-center gap-2.5"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-tile-blue text-[12px]">1</span>Post a plan in 30 seconds</li>
              <li className="flex items-center gap-2.5"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-tile-teal text-[12px]">2</span>Get notified when someone matches your dates</li>
              <li className="flex items-center gap-2.5"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-tile-orange text-[12px]">3</span>Chat, then turn it into a trip together</li>
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/travel-partners/new"
                className="rounded-full bg-primary px-6 py-3 text-[14.5px] font-bold text-white shadow-[0_10px_24px_-10px_oklch(52%_0.18_255/0.7)] transition-transform hover:scale-[1.03]"
              >
                Post where you want to go
              </Link>
              <Link
                href="/travel-partners"
                className="rounded-full bg-white px-6 py-3 text-[14.5px] font-bold text-text-primary ring-1 ring-border transition-colors hover:ring-primary/40"
              >
                Browse travellers
              </Link>
            </div>
          </Reveal>

          {plans.length >= 2 ? (
            <Reveal delay={120} className="min-w-0">
              <Carousel label="Travellers looking for partners" itemClassName="w-[82vw] sm:w-[320px]">
                {plans.map((p) => (
                  <PlanCard key={p.id} plan={p} compact />
                ))}
              </Carousel>
            </Reveal>
          ) : (
            <Reveal scale delay={120} className="relative h-[380px] overflow-hidden rounded-[28px] sm:h-[440px]">
              <SmartImage src={PHOTOS.friendsCliffVan.src} alt={PHOTOS.friendsCliffVan.alt} fill sizes="(min-width:1024px) 600px, 100vw" className="object-cover" />
              <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,oklch(12%_0.03_255/0.75))]" />
              <div className="absolute right-5 bottom-5 left-5 rounded-2xl bg-white/95 p-4 shadow-xl backdrop-blur">
                <p className="text-[12px] font-bold tracking-wide text-text-muted uppercase">Example plan</p>
                <p className="mt-1 font-display text-[17px] font-bold">🏔️ Spiti Valley · mid-June · 7 days</p>
                <p className="mt-1 text-[13px] text-text-tertiary">Backpacker · Photography · looking for 2–3 people</p>
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}
