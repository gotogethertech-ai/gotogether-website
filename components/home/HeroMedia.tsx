"use client";

import { useEffect, useState } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import type { StockPhoto } from "@/lib/stock-photos";

const SLIDE_MS = 6500;

/**
 * Full-bleed hero backdrop.
 *
 * - Photo mode (default): cross-fading slideshow with a slow Ken Burns
 *   drift on each frame, plus a small "📍 place" caption. The first frame
 *   is preloaded as the LCP image; later frames load lazily.
 * - Video mode (when an admin sets hero_video_url): a muted, looping,
 *   inline video over the first photo as poster. Skipped for visitors who
 *   prefer reduced motion or have Save-Data / a slow (2G/3G) connection —
 *   they keep the photo slideshow (or a single still if reduced motion).
 */
export function HeroMedia({ slides, videoUrl }: { slides: StockPhoto[]; videoUrl: string | null }) {
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [allowVideo, setAllowVideo] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const conn = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    const slow = !!conn && (conn.saveData === true || /(^|-)2g|3g/.test(conn.effectiveType ?? ""));
    Promise.resolve().then(() => {
      setReduceMotion(mq.matches);
      setAllowVideo(!!videoUrl && !mq.matches && !slow);
    });
    const onChange = () => setReduceMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [videoUrl]);

  useEffect(() => {
    if (reduceMotion || allowVideo || slides.length < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), SLIDE_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion, allowVideo, slides.length]);

  const current = slides[index];

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-[oklch(25%_0.03_255)]">
      {slides.map((s, i) => (
        <div
          key={s.src}
          className="absolute inset-0 transition-opacity duration-[1400ms] ease-out"
          style={{ opacity: i === index ? 1 : 0 }}
        >
          {/* Only mount a frame once it's current or next, so we don't
              download all five photos up front. */}
          {(i === index || i === (index + 1) % slides.length || i === 0) && (
            <SmartImage
              src={s.src}
              alt=""
              fill
              sizes="100vw"
              preload={i === 0}
              fetchPriority={i === 0 ? "high" : "auto"}
              fallbackSrc="/placeholders/scenic.svg"
              className={`object-cover ${i === index && !reduceMotion ? "ken-burns" : ""}`}
              // restart the drift each time this frame becomes current
              key={i === index ? `on-${index}` : "off"}
            />
          )}
        </div>
      ))}

      {allowVideo && videoUrl && (
        <video
          className="absolute inset-0 h-full w-full object-cover"
          src={videoUrl}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={slides[0]?.src}
        />
      )}

      {/* Legibility scrims: darker at the bottom-left where the copy sits. */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,oklch(15%_0.03_255/0.55)_0%,oklch(15%_0.03_255/0.15)_35%,oklch(15%_0.03_255/0.35)_65%,oklch(12%_0.03_255/0.85)_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_70%,oklch(12%_0.03_255/0.55),transparent_60%)]" />

      {!allowVideo && current?.place && (
        <div className="absolute right-5 bottom-5 hidden items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 text-[11.5px] font-medium text-white/90 backdrop-blur-md md:flex">
          <span>📍</span>
          <span key={current.place} className="hero-fade-in">
            {current.place}
          </span>
        </div>
      )}
    </div>
  );
}
