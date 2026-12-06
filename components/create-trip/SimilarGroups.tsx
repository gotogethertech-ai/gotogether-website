"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import { getRealExploreTrips } from "@/lib/real-explore";
import { areaForDestination, rangesOverlap } from "@/lib/areas";
import type { ExploreTrip } from "@/lib/mock-data";

/**
 * "People are already going" — shown in Create Trip as soon as an area +
 * month is picked, BEFORE a new trip is created. Same-area community
 * trips whose window overlaps the chosen one, with open spots, sorted
 * exact-destination first. Joining is the main action; creating your own
 * stays possible.
 */
export function SimilarGroups({
  destinationName,
  start,
  end,
  onCount,
}: {
  destinationName: string | null;
  start: string | null;
  end: string | null;
  onCount?: (n: number) => void;
}) {
  const [trips, setTrips] = useState<ExploreTrip[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getRealExploreTrips()
      .then((t) => {
        if (!cancelled) setTrips(t);
      })
      .catch(() => setTrips([]));
    return () => {
      cancelled = true;
    };
  }, []);

  const area = areaForDestination(destinationName);
  const matches = useMemo(() => {
    if (!trips || !destinationName || !start || !end) return [];
    const target = destinationName.toLowerCase();
    return trips
      .filter((t) => t.type === "community")
      .filter((t) => {
        const sameArea = area ? areaForDestination(t.destination)?.slug === area.slug : t.destination.toLowerCase() === target;
        const open = !t.maxGroupSize || (t.joinedCount ?? 0) < t.maxGroupSize;
        return sameArea && open && rangesOverlap({ start, end }, { start: t.startDate ?? null, end: t.deadlineDate ?? null });
      })
      .sort((a, b) => Number(b.destination.toLowerCase() === target) - Number(a.destination.toLowerCase() === target));
  }, [trips, destinationName, start, end, area]);

  useEffect(() => {
    onCount?.(matches.length);
  }, [matches.length, onCount]);

  if (!destinationName || !start || !end || trips === null || matches.length === 0) return null;

  return (
    <section
      aria-live="polite"
      className="hero-fade-in mt-6 rounded-[20px] border-2 border-[oklch(80%_0.12_145)] bg-[oklch(97%_0.03_145)] p-4"
    >
      <p className="text-[12px] font-bold tracking-wide text-trust-fg uppercase">✨ Groups already forming</p>
      <h3 className="mt-0.5 font-display text-[17px] font-bold">
        {matches.length} group{matches.length === 1 ? " is" : "s are"} going to {area?.name ?? destinationName} around then
      </h3>
      <p className="mb-3 text-[12.5px] text-text-tertiary">
        Joining an existing group is the fastest way to actually go. You can still create your own below.
      </p>
      <ul className="space-y-2.5">
        {matches.slice(0, 4).map((t) => {
          const spots = t.maxGroupSize ? t.maxGroupSize - (t.joinedCount ?? 0) : null;
          return (
            <li key={t.id} className="flex items-center gap-3 rounded-2xl bg-white p-2.5 ring-1 ring-border">
              <div className="relative h-14 w-16 flex-none overflow-hidden rounded-xl bg-surface-hover">
                <SmartImage src={t.imgSrc} alt="" fill sizes="64px" className="object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-bold">{t.title}</p>
                <p className="truncate text-[11.5px] text-text-muted">
                  📍 {t.destination} · {t.dates}
                </p>
                <p className="text-[11.5px] text-text-tertiary">
                  {t.joinedCount ?? 0} going{spots !== null ? ` · ${spots} spot${spots === 1 ? "" : "s"} left` : ""}
                </p>
              </div>
              <Link
                href={`/trips/${t.id}`}
                target="_blank"
                className="flex-none rounded-full bg-primary px-3.5 py-2 text-[12.5px] font-bold text-white hover:bg-primary-hover"
              >
                View &amp; join
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
