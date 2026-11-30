import Link from "next/link";
import { HeroMedia } from "@/components/home/HeroMedia";
import { HeroSearchPanel } from "@/components/home/HeroSearchPanel";
import { CountUp } from "@/components/home/CountUp";
import { HERO_SLIDES } from "@/lib/stock-photos";
import type { HomeStats } from "@/lib/home-data-server";

/**
 * Full-bleed photo/video hero. Copy uses the brand tagline; stats are live
 * counts and each one hides itself at zero (no invented numbers).
 */
export function HeroSection({ stats, videoUrl }: { stats: HomeStats; videoUrl: string | null }) {
  const statItems = [
    { value: stats.liveTrips, label: stats.liveTrips === 1 ? "trip open to join" : "trips open to join" },
    { value: stats.travellers, label: "travellers" },
    { value: stats.destinations, label: "destinations" },
    { value: stats.companies, label: stats.companies === 1 ? "verified travel company" : "verified travel companies" },
  ].filter((s) => s.value > 0);

  return (
    <section className="relative isolate flex min-h-[640px] items-end overflow-hidden text-white md:min-h-[88vh] md:max-h-[920px]">
      <HeroMedia slides={HERO_SLIDES} videoUrl={videoUrl} />

      <div className="relative mx-auto w-full max-w-(--section-max-width) px-5 pt-16 pb-14 sm:px-8 md:pt-28 md:pb-20">
        <p className="hero-fade-in mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-[12px] font-semibold tracking-wide backdrop-blur-md">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[oklch(80%_0.18_145)] opacity-75 motion-reduce:hidden" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[oklch(75%_0.18_145)]" />
          </span>
          India&apos;s travel-together community
        </p>

        <h1
          className="hero-fade-in mb-4 max-w-[760px] font-display text-[42px] leading-[1.02] font-bold tracking-tight drop-shadow-[0_2px_24px_oklch(10%_0.03_255/0.5)] sm:text-[56px] lg:text-[72px]"
          style={{ animationDelay: "80ms" }}
        >
          Don&apos;t just travel.{" "}
          <span className="text-gradient-sunrise">Find your people.</span>
        </h1>

        <p
          className="hero-fade-in mb-8 max-w-[560px] text-[16px] leading-relaxed text-white/85 sm:text-[17.5px]"
          style={{ animationDelay: "160ms" }}
        >
          Join trips already being planned, meet travellers heading your way, and
          chat with the group before you go &mdash; weekend escapes, Himalayan treks
          and beach breaks across India.
        </p>

        <div className="hero-fade-in" style={{ animationDelay: "240ms" }}>
          <HeroSearchPanel />
        </div>

        <div
          className="hero-fade-in mt-5 flex flex-wrap items-center gap-x-6 gap-y-3"
          style={{ animationDelay: "320ms" }}
        >
          <Link
            href="/create-trip"
            className="text-[14px] font-semibold text-white/90 underline-offset-4 hover:text-white hover:underline"
          >
            Have a trip in mind? Create your own &rarr;
          </Link>
        </div>

        {statItems.length > 0 && (
          <dl
            className="hero-fade-in mt-10 grid max-w-[760px] grid-cols-2 gap-x-8 gap-y-4 border-t border-white/20 pt-6 sm:flex sm:flex-wrap"
            style={{ animationDelay: "400ms" }}
          >
            {statItems.map((s) => (
              <div key={s.label}>
                <dt className="sr-only">{s.label}</dt>
                <dd className="font-display text-[28px] leading-none font-bold sm:text-[32px]">
                  <CountUp value={s.value} />
                </dd>
                <dd className="mt-1 text-[12.5px] text-white/75">{s.label}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <a
        href="#trips"
        aria-label="Scroll to trips"
        className="float-y absolute bottom-5 left-1/2 hidden -translate-x-1/2 text-white/70 hover:text-white md:block"
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </a>
    </section>
  );
}
