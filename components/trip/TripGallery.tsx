"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SmartImage } from "@/components/ui/SmartImage";

export type GalleryItem = { src: string; alt: string; type: "image" | "video" };

/**
 * Trip page hero gallery: one large frame + up to four tiles (desktop),
 * swipeable strip (mobile), and a full-screen viewer with arrows,
 * keyboard (←/→/Esc) and swipe. A single image renders as a wide hero.
 */
export function TripGallery({ items, fallbackSrc }: { items: GalleryItem[]; fallbackSrc: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const photos = items.length ? items : [{ src: fallbackSrc, alt: "", type: "image" as const }];
  const first = photos[0];
  const tiles = photos.slice(1, 5);
  const extra = photos.length - 5;

  return (
    <>
      {photos.length === 1 ? (
        <button
          type="button"
          onClick={() => setOpen(0)}
          className="group relative block h-[240px] w-full overflow-hidden rounded-[24px] bg-surface-hover sm:h-[360px] lg:h-[440px]"
          aria-label="View photo full screen"
        >
          <Media item={first} fallbackSrc={fallbackSrc} priority sizes="(min-width: 1200px) 1200px, 100vw" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_60%,oklch(10%_0.02_255/0.35))]" />
        </button>
      ) : (
        <div className="relative">
          {/* Mobile: swipe strip */}
          <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-2 overflow-x-auto px-5 sm:hidden">
            {photos.map((p, i) => (
              <button
                key={p.src + i}
                type="button"
                onClick={() => setOpen(i)}
                className="relative h-[260px] w-[86vw] flex-none snap-center overflow-hidden rounded-[20px] bg-surface-hover"
                aria-label={`View photo ${i + 1} of ${photos.length}`}
              >
                <Media item={p} fallbackSrc={fallbackSrc} priority={i === 0} sizes="86vw" />
              </button>
            ))}
          </div>

          {/* Desktop: mosaic */}
          <div className="hidden h-[420px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-[24px] sm:grid lg:h-[460px]">
            <button
              type="button"
              onClick={() => setOpen(0)}
              className={`group relative overflow-hidden bg-surface-hover ${tiles.length ? "col-span-2 row-span-2" : "col-span-4 row-span-2"}`}
              aria-label="View photo 1"
            >
              <Media item={first} fallbackSrc={fallbackSrc} priority sizes="(min-width: 1200px) 600px, 50vw" hover />
            </button>
            {tiles.map((p, i) => (
              <button
                key={p.src + i}
                type="button"
                onClick={() => setOpen(i + 1)}
                className={`group relative overflow-hidden bg-surface-hover ${
                  tiles.length === 1 ? "col-span-2 row-span-2" : tiles.length === 2 ? "col-span-2" : tiles.length === 3 && i === 0 ? "col-span-2" : ""
                }`}
                aria-label={`View photo ${i + 2}`}
              >
                <Media item={p} fallbackSrc={fallbackSrc} sizes="300px" hover />
                {i === tiles.length - 1 && extra > 0 && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/45 font-display text-[22px] font-bold text-white">
                    +{extra}
                  </span>
                )}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setOpen(0)}
            className="absolute right-4 bottom-4 hidden items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-[13px] font-bold text-text-primary shadow-lg backdrop-blur hover:bg-white sm:flex"
          >
            ▦ Show all {photos.length} {photos.some((p) => p.type === "video") ? "photos & videos" : "photos"}
          </button>
        </div>
      )}

      {open !== null && <Lightbox items={photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} fallbackSrc={fallbackSrc} />}
    </>
  );
}

function Media({
  item,
  fallbackSrc,
  priority = false,
  sizes,
  hover = false,
}: {
  item: GalleryItem;
  fallbackSrc: string;
  priority?: boolean;
  sizes: string;
  hover?: boolean;
}) {
  if (item.type === "video") {
    return (
      <>
        <video src={item.src} muted playsInline loop autoPlay preload="metadata" className="absolute inset-0 h-full w-full object-cover" />
        <span className="absolute top-3 left-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white">▶ Video</span>
      </>
    );
  }
  return (
    <SmartImage
      src={item.src}
      alt={item.alt}
      fill
      sizes={sizes}
      preload={priority}
      fallbackSrc={fallbackSrc}
      className={`object-cover ${hover ? "transition-transform duration-700 group-hover:scale-105" : ""}`}
    />
  );
}

function Lightbox({
  items,
  index,
  onIndex,
  onClose,
  fallbackSrc,
}: {
  items: GalleryItem[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  fallbackSrc: string;
}) {
  const touchX = useRef<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const go = useCallback((d: number) => onIndex((index + d + items.length) % items.length), [index, items.length, onIndex]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [go, onClose]);

  const item = items[index];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      className="fixed inset-0 z-[200] flex flex-col bg-[oklch(10%_0.01_255/0.96)]"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      <div className="flex items-center justify-between px-5 py-4 text-white">
        <span className="text-[13px] font-semibold text-white/80">
          {index + 1} / {items.length}
        </span>
        <button ref={closeRef} onClick={onClose} className="rounded-full bg-white/10 px-4 py-2 text-[13px] font-bold hover:bg-white/20">
          ✕ Close
        </button>
      </div>
      <div className="relative flex-1">
        {item.type === "video" ? (
          <video key={item.src} src={item.src} controls autoPlay playsInline className="absolute inset-0 m-auto max-h-full max-w-full" />
        ) : (
          <SmartImage key={item.src} src={item.src} alt={item.alt} fill sizes="100vw" fallbackSrc={fallbackSrc} className="object-contain" />
        )}
        {items.length > 1 && (
          <>
            <button
              onClick={() => go(-1)}
              aria-label="Previous photo"
              className="absolute top-1/2 left-3 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-[22px] text-white hover:bg-white/20"
            >
              ‹
            </button>
            <button
              onClick={() => go(1)}
              aria-label="Next photo"
              className="absolute top-1/2 right-3 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-[22px] text-white hover:bg-white/20"
            >
              ›
            </button>
          </>
        )}
      </div>
      {items.length > 1 && (
        <div className="no-scrollbar flex justify-center gap-2 overflow-x-auto px-5 py-4">
          {items.map((p, i) => (
            <button
              key={p.src + i}
              onClick={() => onIndex(i)}
              aria-label={`Go to photo ${i + 1}`}
              className={`relative h-14 w-20 flex-none overflow-hidden rounded-lg ring-2 transition ${i === index ? "ring-white" : "opacity-60 ring-transparent hover:opacity-100"}`}
            >
              {p.type === "video" ? (
                <span className="flex h-full w-full items-center justify-center bg-white/10 text-white">▶</span>
              ) : (
                <SmartImage src={p.src} alt="" fill sizes="80px" fallbackSrc={fallbackSrc} className="object-cover" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
