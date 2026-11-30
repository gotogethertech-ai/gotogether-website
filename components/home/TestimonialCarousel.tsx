"use client";

import { useEffect, useState } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import type { TestimonialRow } from "@/lib/testimonials-server";
import type { StockPhoto } from "@/lib/stock-photos";

const ROTATE_MS = 7000;

/**
 * Auto-advancing testimonial slider (pauses on hover/focus and under
 * reduced motion). Quotes are admin-curated, consent-gated testimonials.
 * The backdrop photos are scenic stock images, not photos of the quoted
 * people — so the caption never implies the photo is of them.
 */
export function TestimonialCarousel({
  testimonials,
  backdrops,
}: {
  testimonials: TestimonialRow[];
  backdrops: StockPhoto[];
}) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || testimonials.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((x) => (x + 1) % testimonials.length), ROTATE_MS);
    return () => window.clearInterval(id);
  }, [paused, testimonials.length]);

  if (testimonials.length === 0) return null;
  const t = testimonials[i];
  const photo = backdrops[i % backdrops.length];

  return (
    <section
      className="relative isolate overflow-hidden py-24 text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {backdrops.map((b) => (
        <div
          key={b.src}
          aria-hidden
          className="absolute inset-0 -z-10 transition-opacity duration-1000"
          style={{ opacity: b === photo ? 1 : 0 }}
        >
          <SmartImage src={b.src} alt="" fill sizes="100vw" className="object-cover" loading="lazy" />
        </div>
      ))}
      <div aria-hidden className="absolute inset-0 -z-10 bg-[oklch(15%_0.03_255/0.72)]" />

      <div className="mx-auto max-w-[860px] px-5 text-center sm:px-8">
        <p className="mb-6 text-[12px] font-bold tracking-[0.14em] text-[oklch(82%_0.12_70)] uppercase">What travellers say</p>
        <div aria-live="polite" className="min-h-[200px]">
          <blockquote key={t.id} className="hero-fade-in font-display text-[22px] leading-snug font-medium sm:text-[28px]">
            &ldquo;{t.quote}&rdquo;
          </blockquote>
          <figcaption key={`${t.id}-c`} className="hero-fade-in mt-6 flex items-center justify-center gap-3" style={{ animationDelay: "120ms" }}>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 font-display text-[15px] font-bold ring-2 ring-white/40">
              {t.attributed_name.slice(0, 1).toUpperCase()}
            </span>
            <span className="text-left">
              <span className="block text-[15px] font-bold">{t.attributed_name}</span>
              {t.attributed_location && <span className="block text-[12.5px] text-white/70">{t.attributed_location}</span>}
            </span>
          </figcaption>
        </div>

        {testimonials.length > 1 && (
          <div className="mt-8 flex items-center justify-center gap-2" role="tablist" aria-label="Choose testimonial">
            {testimonials.map((x, xi) => (
              <button
                key={x.id}
                role="tab"
                aria-selected={xi === i}
                aria-label={`Testimonial ${xi + 1}`}
                onClick={() => setI(xi)}
                className={`h-2 rounded-full transition-all ${xi === i ? "w-8 bg-white" : "w-2 bg-white/40 hover:bg-white/70"}`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
