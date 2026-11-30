"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import { browsePlans } from "@/lib/real-travel-plans";
import { formatPlanDates, type BrowsePlanRow } from "@/lib/travel-plans";

/**
 * "Travellers also heading to X" strip for destination and trip pages —
 * real open travel plans for the same place. Renders nothing when there
 * are none (or the feature isn't switched on yet).
 */
export function PeopleAlsoGoing({ destination }: { destination: string }) {
  const [plans, setPlans] = useState<BrowsePlanRow[]>([]);

  useEffect(() => {
    if (!destination || destination === "—") return;
    let cancelled = false;
    browsePlans({ destination }, 0, 8).then((r) => {
      if (!cancelled) setPlans(r.plans);
    });
    return () => {
      cancelled = true;
    };
  }, [destination]);

  if (plans.length === 0) return null;

  return (
    <section className="mx-auto max-w-(--section-max-width) px-5 pb-10 sm:px-8">
      <div className="rounded-[24px] bg-[linear-gradient(135deg,oklch(96%_0.03_255),oklch(97%_0.03_185))] p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[12px] font-bold tracking-[0.12em] text-primary uppercase">Find travel partners</p>
            <h2 className="font-display text-[20px] font-bold">
              {plans.length} traveller{plans.length === 1 ? "" : "s"} also heading to {destination}
            </h2>
          </div>
          <Link
            href={`/travel-partners?destination=${encodeURIComponent(destination)}`}
            className="text-[13.5px] font-semibold text-primary hover:underline"
          >
            See all &rarr;
          </Link>
        </div>
        <ul className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
          {plans.map((p) => (
            <li key={p.id} className="flex-none">
              <Link
                href={`/travel-partners?destination=${encodeURIComponent(destination)}`}
                className="flex w-[230px] items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-border transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className="relative h-11 w-11 flex-none overflow-hidden rounded-full bg-surface-avatar">
                  {p.avatar_url ? (
                    <SmartImage src={p.avatar_url} alt="" fill sizes="44px" className="object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center font-bold">{p.first_name.slice(0, 1)}</span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-bold">
                    {p.first_name}
                    {p.age ? `, ${p.age}` : ""} {p.verification_status === "id_verified" && <span className="text-trust-fg">✓</span>}
                  </span>
                  <span className="block truncate text-[12px] text-text-muted">{formatPlanDates(p.start_date, p.end_date, p.flexible_days)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
