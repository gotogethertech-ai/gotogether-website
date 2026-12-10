"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { PlanningProgress } from "@/components/planning/PlanningProgress";
import { computePlanningStatus, type PlanningSignals } from "@/lib/planning";
import { getMyPlanningSignals } from "@/lib/real-planning";

/**
 * "Your trips" on the home page: every community trip the signed-in user
 * is organising or has joined, each with its automatic planning stage
 * and progress. Renders nothing for visitors or people with no trips.
 */
export function MyTripsPlanning({ className = "" }: { className?: string }) {
  const { user } = useAuth();
  const [signals, setSignals] = useState<PlanningSignals[] | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getMyPlanningSignals().then(({ signals: s }) => {
      if (!cancelled) setSignals(s);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const rows = useMemo(
    () =>
      (signals ?? [])
        .map((s) => ({ s, status: computePlanningStatus(s) }))
        .sort((a, b) => Number(a.status.stage === "done") - Number(b.status.stage === "done")),
    [signals]
  );

  if (!user || rows.length === 0) return null;

  return (
    <section className={`mx-auto max-w-(--section-max-width) px-5 sm:px-8 ${className}`}>
      <div className="mb-3 flex items-end justify-between">
        <div>
          <p className="text-[12px] font-bold tracking-[0.14em] text-primary uppercase">Your trips</p>
          <h2 className="font-display text-[22px] font-bold">How your plans are coming along</h2>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ s, status }) => (
          <PlanningProgress key={s.trip_id} status={status} tripId={s.trip_id} title={s.title} destination={s.destination} />
        ))}
      </div>
    </section>
  );
}
