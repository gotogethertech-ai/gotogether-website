"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Horizontal snap carousel: swipe on touch, arrow buttons on desktop,
 * edge fades that appear only when there's more to scroll. Children are
 * laid out as fixed-width slides (itemClassName controls the width).
 */
export function Carousel({
  children,
  itemClassName = "w-[82vw] sm:w-[340px] lg:w-[370px]",
  label,
}: {
  children: ReactNode;
  itemClassName?: string;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    Promise.resolve().then(update);
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const scrollBy = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(300, el.clientWidth * 0.8), behavior: "smooth" });
  };

  return (
    <div className="relative" role="region" aria-roledescription="carousel" aria-label={label}>
      <div
        ref={ref}
        className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 pt-1 pb-6 sm:-mx-8 sm:scroll-px-8 sm:px-8"
      >
        {Children.map(children, (child) => (
          <div className={`flex-none snap-start ${itemClassName}`}>{child}</div>
        ))}
      </div>

      <button
        type="button"
        aria-label="Previous"
        onClick={() => scrollBy(-1)}
        className={`absolute top-[38%] -left-4 z-10 hidden h-11 w-11 items-center justify-center rounded-full bg-white text-text-primary shadow-[0_8px_24px_-6px_oklch(20%_0.03_255/0.35)] ring-1 ring-border transition-all hover:scale-105 md:flex ${
          canPrev ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <button
        type="button"
        aria-label="Next"
        onClick={() => scrollBy(1)}
        className={`absolute top-[38%] -right-4 z-10 hidden h-11 w-11 items-center justify-center rounded-full bg-white text-text-primary shadow-[0_8px_24px_-6px_oklch(20%_0.03_255/0.35)] ring-1 ring-border transition-all hover:scale-105 md:flex ${
          canNext ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>
    </div>
  );
}
