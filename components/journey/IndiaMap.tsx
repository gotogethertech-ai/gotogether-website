"use client";

import { useMemo, useState } from "react";
import indiaMap from "@svg-maps/india";
import { STATE_TO_MAP_ID, projectLatLng } from "@/lib/journey";

type SvgMap = { viewBox: string; locations: { id: string; name: string; path: string }[] };
const india = indiaMap as unknown as SvgMap;

export type MapPin = { name: string; lat: number; lng: number; kind: "visited" | "bucket" };

/**
 * India map: visited states filled in brand blue (darker for more
 * visits), visited places as blue dots, bucket-list places as orange
 * rings (shape differs too, so identity never relies on colour alone).
 * Hover/tap a state or pin for its name. Map data: @svg-maps/india
 * (CC BY 4.0) — pre-2019 boundaries, so Ladakh is drawn within J&K.
 */
export function IndiaMap({
  visitedStates,
  pins,
  compact = false,
}: {
  visitedStates: Record<string, number>;
  pins: MapPin[];
  compact?: boolean;
}) {
  const [hover, setHover] = useState<string | null>(null);

  const countById = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [state, n] of Object.entries(visitedStates)) {
      const id = STATE_TO_MAP_ID[state.trim().toLowerCase()];
      if (id) out[id] = (out[id] ?? 0) + n;
    }
    return out;
  }, [visitedStates]);

  const fillFor = (id: string) => {
    const n = countById[id] ?? 0;
    if (n === 0) return "var(--map-empty)";
    if (n === 1) return "oklch(72% 0.12 255)";
    if (n <= 3) return "oklch(60% 0.16 255)";
    return "oklch(48% 0.18 255)";
  };

  const projected = pins.map((p) => ({ ...p, ...projectLatLng(p.lat, p.lng) }));

  return (
    <figure className="relative">
      <svg
        viewBox={india.viewBox}
        role="img"
        aria-label={`Map of India with ${Object.keys(countById).length} visited states highlighted`}
        className={`mx-auto block h-auto w-full ${compact ? "max-w-[360px]" : "max-w-[560px]"} [--map-empty:oklch(94%_0.008_255)]`}
      >
        {india.locations.map((loc) => {
          const n = countById[loc.id] ?? 0;
          return (
            <path
              key={loc.id}
              d={loc.path}
              fill={fillFor(loc.id)}
              stroke="#fff"
              strokeWidth={0.8}
              className="cursor-default transition-[fill,opacity] duration-300 hover:opacity-85"
              onMouseEnter={() => setHover(`${loc.name}${n ? ` · ${n} place${n === 1 ? "" : "s"}` : ""}`)}
              onMouseLeave={() => setHover(null)}
              onClick={() => setHover(`${loc.name}${n ? ` · ${n} place${n === 1 ? "" : "s"}` : ""}`)}
            >
              <title>{loc.name}</title>
            </path>
          );
        })}
        {projected.map((p, i) =>
          p.kind === "visited" ? (
            <circle
              key={`v-${i}`}
              cx={p.x}
              cy={p.y}
              r={compact ? 5 : 4.5}
              fill="oklch(40% 0.18 255)"
              stroke="#fff"
              strokeWidth={2}
              onMouseEnter={() => setHover(`📍 ${p.name}`)}
              onMouseLeave={() => setHover(null)}
            >
              <title>{`${p.name} (visited)`}</title>
            </circle>
          ) : (
            <g key={`b-${i}`} onMouseEnter={() => setHover(`⭐ ${p.name} (bucket list)`)} onMouseLeave={() => setHover(null)}>
              <circle cx={p.x} cy={p.y} r={compact ? 7 : 6.5} fill="#fff" />
              <circle cx={p.x} cy={p.y} r={compact ? 5 : 4.5} fill="none" stroke="oklch(66% 0.17 45)" strokeWidth={2.5} />
              <title>{`${p.name} (bucket list)`}</title>
            </g>
          )
        )}
      </svg>

      <div aria-live="polite" className="pointer-events-none absolute top-2 left-2 min-h-[28px]">
        {hover && (
          <span className="rounded-full bg-text-primary px-3 py-1 text-[12px] font-semibold text-white shadow">{hover}</span>
        )}
      </div>

      {!compact && (
        <figcaption className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12px] text-text-secondary">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-[oklch(60%_0.16_255)]" /> States visited
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-white bg-[oklch(40%_0.18_255)] ring-1 ring-[oklch(40%_0.18_255)]" /> Places visited
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full border-[2.5px] border-[oklch(66%_0.17_45)]" /> Bucket list
          </span>
          <span className="text-text-muted">Map: @svg-maps/india, CC BY 4.0</span>
        </figcaption>
      )}
    </figure>
  );
}
