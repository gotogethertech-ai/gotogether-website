"use client";

import { useEffect, useState } from "react";
import { PlanningProgress } from "@/components/planning/PlanningProgress";
import { computePlanningStatus, type PlanningStatus } from "@/lib/planning";
import { getSignals } from "@/lib/real-planning";

/**
 * Slim automatic planning status for the top of a trip's group chat.
 * Re-reads whenever `refreshKey` changes (e.g. the message count), so a
 * trip moves from "Group forming" to "Discussing" as soon as people talk.
 */
export function TripPlanningBar({ tripId, refreshKey }: { tripId: string; refreshKey?: number }) {
  const [status, setStatus] = useState<PlanningStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSignals([tripId]).then(({ signals }) => {
      if (!cancelled) setStatus(signals[0] ? computePlanningStatus(signals[0]) : null);
    });
    return () => {
      cancelled = true;
    };
  }, [tripId, refreshKey]);

  if (!status) return null;
  return <PlanningProgress status={status} tripId={tripId} variant="compact" />;
}
