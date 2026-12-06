"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import { getRealExploreTrips } from "@/lib/real-explore";
import { areaForDestination, areaKey, formatMonthWindow, readMonthWindow } from "@/lib/areas";
import type { ExploreTrip } from "@/lib/mock-data";

type Pod = {
  key: string;
  areaName: string;
  state: string | null;
  month: string; // YYYY-MM
  trips: ExploreTrip[];
  going: number;
  places: string[];
  cover: string;
};

function monthOf(t: ExploreTrip): string | null {
  const mw = readMonthWindow(t.startDate ?? null, t.deadlineDate ?? null);
  if (mw) return mw.month;
  return t.startDate ? t.startDate.slice(0, 7) : null;
}

/**
 * "Groups forming": open community trips pooled by AREA + MONTH, so a
 * visitor sees "Manali–Kasol · December · 3 groups · 7 going" instead of
 * three unrelated single trips. Each pod links to Explore pre-filtered.
 */
export function GroupsForming({ destination, month }: { destination?: string; month?: string }) {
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

  const pods = useMemo(() => {
    if (!trips) return [];
    const wantedArea = destination ? areaForDestination(destination) : null;
    const map = new Map<string, Pod>();
    for (const t of trips) {
      if (t.type !== "community") continue;
      if (t.maxGroupSize && (t.joinedCount ?? 0) >= t.maxGroupSize) continue;
      const m = monthOf(t);
      if (!m) continue;
      if (month && m !== month) continue;
      const area = areaForDestination(t.destination);
      if (destination) {
        const exact = t.destination.toLowerCase().includes(destination.toLowerCase());
        if (!exact && !(wantedArea && area?.slug === wantedArea.slug)) continue;
      }
      const key = `${areaKey(t.destination)}|${m}`;
      const pod =
        map.get(key) ??
        ({ key, areaName: area?.name ?? t.destination, state: area?.state ?? null, month: m, trips: [], going: 0, places: [], cover: t.imgSrc } as Pod);
      pod.trips.push(t);
      pod.going += Math.max(1, t.joinedCount ?? 0);
      if (!pod.places.includes(t.destination)) pod.places.push(t.destination);
      map.set(key, pod);
    }
    return Array.from(map.values()).sort((a, b) => b.going - a.going || a.month.localeCompare(b.month));
  }, [trips, destination, month]);

  if (trips === null) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[200px] rounded-[22px] skeleton" />
        ))}
      </div>
    );
  }

  if (pods.length === 0) {
    return (
      <div className="rounded-[22px] bg-surface px-6 py-10 text-center ring-1 ring-border">
        <p className="text-[32px]">🏕️</p>
        <p className="mt-1 font-display text-[18px] font-bold">No groups forming {destination || month ? "for this yet" : "yet"}</p>
        <p className="mx-auto mt-1 max-w-[420px] text-[13.5px] text-text-tertiary">
          Start one — pick a place and a month, and others heading the same way will join you.
        </p>
        <Link href="/create-trip" className="mt-4 inline-block rounded-full bg-accent px-6 py-3 text-[14px] font-bold text-white">
          + Plan a trip
        </Link>
      </div>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {pods.map((p) => (
        <li key={p.key}>
          <Link
            href={`/explore?destination=${encodeURIComponent(p.places[0])}&month=${p.month}`}
            className="group block overflow-hidden rounded-[22px] bg-surface ring-1 ring-border transition-all hover:-translate-y-1 hover:shadow-[0_20px_40px_-20px_oklch(20%_0.04_255/0.4)]"
          >
            <div className="relative h-[120px]">
              <SmartImage src={p.cover} alt="" fill sizes="380px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_20%,oklch(12%_0.03_255/0.8))]" />
              <div className="absolute bottom-3 left-4 text-white">
                <p className="font-display text-[20px] leading-tight font-bold">{p.areaName}</p>
                <p className="text-[12.5px] font-semibold text-white/85">🗓️ {formatMonthWindow(p.month, "any")}</p>
              </div>
              <span className="absolute top-3 right-3 rounded-full bg-[oklch(75%_0.16_145)] px-2.5 py-1 text-[11.5px] font-bold text-[oklch(25%_0.08_145)]">
                {p.going} going
              </span>
            </div>
            <div className="p-4">
              <p className="text-[13px] font-semibold text-text-secondary">
                {p.trips.length} group{p.trips.length === 1 ? "" : "s"} · {p.places.slice(0, 3).join(", ")}
                {p.places.length > 3 ? ` +${p.places.length - 3}` : ""}
              </p>
              <ul className="mt-2 space-y-1">
                {p.trips.slice(0, 2).map((t) => (
                  <li key={t.id} className="truncate text-[12px] text-text-muted">
                    • {t.title} — {t.dates}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[13px] font-bold text-primary">See groups &amp; join →</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
