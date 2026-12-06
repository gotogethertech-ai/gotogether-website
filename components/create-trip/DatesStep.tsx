"use client";

import { useEffect, useMemo, useState } from "react";
import { StepShell } from "./StepShell";
import { useCreateTrip } from "@/lib/create-trip-context";
import { SimilarGroups } from "./SimilarGroups";
import { getDestinations } from "@/lib/admin/data";
import {
  areaForDestination,
  inSeason,
  LENGTHS,
  lengthFromDuration,
  readMonthWindow,
  upcomingMonths,
  windowRange,
  WINDOWS,
  type MonthWindow,
  type TripLength,
} from "@/lib/areas";


function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Step 2 — Availability, replacing the old Fixed/Flexible exact-date step.
 * Per the Aug 24 product decision: a trip doesn't commit to one start date
 * or one length. The host instead drags two range sliders — when the trip
 * could plausibly begin (availability window) and how long it could run
 * (duration range) — so two travellers a day or two apart on their own
 * plans still see the trip as a match instead of missing each other over
 * an exact date that was never load-bearing to begin with.
 */
export function DatesStep({
  onBack,
  onContinue,
}: {
  onBack: () => void;
  onContinue: () => void;
}) {
  const { fields, update, markStepComplete } = useCreateTrip();
  const today = useMemo(() => todayIso(), []);
  const isPartner = fields.kind === "verified_partner";

  // Default the window/duration in once, the first time this step is
  // reached with nothing set yet, so the sliders start somewhere sensible
  // rather than both handles pinned to day 0.
  const availabilityStart = fields.availabilityStart || today;
  const availabilityEnd = fields.availabilityEnd || addDays(today, 7);
  const durationMin = fields.durationMin ?? 4;
  const durationMax = fields.durationMax ?? 6;

  const communityValid =
    !!fields.availabilityStart && !!fields.availabilityEnd && !!fields.durationMin && !!fields.durationMax;
  const partnerValid =
    !!fields.fixedStartDate && !!fields.fixedEndDate && fields.fixedEndDate >= fields.fixedStartDate;
  const valid = isPartner ? partnerValid : true; // community always auto-fills defaults below

  function handleContinue() {
    if (isPartner) {
      if (!partnerValid) return;
    } else if (!communityValid) {
      // Commit the defaults if the host never touched a slider, so
      // Continue always leaves fields fully populated.
      update({ availabilityStart, availabilityEnd, durationMin, durationMax });
    }
    markStepComplete("dates");
    onContinue();
  }

  if (isPartner) {
    return (
      <StepShell
        step="dates"
        title="When does this trip depart?"
        subtitle="Verified Partner trips run on a confirmed, fixed schedule — not a flexible window like community trips."
        onBack={onBack}
        onContinue={handleContinue}
        continueDisabled={!valid}
        hasUnsavedInput={!!fields.fixedStartDate || !!fields.fixedEndDate}
      >
        <div className="mb-5">
          <label htmlFor="fixed-start" className="mb-1.5 block text-[11px] font-semibold text-text-tertiary">
            Departure date
          </label>
          <input
            id="fixed-start"
            type="date"
            min={today}
            value={fields.fixedStartDate}
            onChange={(e) =>
              update({
                fixedStartDate: e.target.value,
                fixedEndDate: fields.fixedEndDate && fields.fixedEndDate < e.target.value ? "" : fields.fixedEndDate,
              })
            }
            className="w-full rounded-xl border-[1.5px] border-border-input px-3.5 py-3 text-sm outline-none focus:border-primary"
          />
        </div>
        <div>
          <label htmlFor="fixed-end" className="mb-1.5 block text-[11px] font-semibold text-text-tertiary">
            Return date
          </label>
          <input
            id="fixed-end"
            type="date"
            min={fields.fixedStartDate || today}
            value={fields.fixedEndDate}
            onChange={(e) => update({ fixedEndDate: e.target.value })}
            disabled={!fields.fixedStartDate}
            className="w-full rounded-xl border-[1.5px] border-border-input px-3.5 py-3 text-sm outline-none focus:border-primary disabled:bg-surface-tint disabled:text-text-muted"
          />
        </div>
        <p className="mt-4 text-[11.5px] text-text-tertiary">
          Travellers see these exact dates — there&apos;s no flexible window for partner trips.
        </p>
      </StepShell>
    );
  }

  return <CommunityWhen onBack={onBack} onContinue={onContinue} />;
}

/**
 * Community trips: month + part of month + trip length — not exact dates.
 * Exact dates are agreed later by the group (date poll on the trip page),
 * so "Manali on the 12th" and "Kasol on the 20th" end up in one group.
 */
function CommunityWhen({ onBack, onContinue }: { onBack: () => void; onContinue: () => void }) {
  const { fields, update, markStepComplete } = useCreateTrip();
  const months = useMemo(() => upcomingMonths(12), []);
  const existing = readMonthWindow(fields.availabilityStart || null, fields.availabilityEnd || null);
  const [month, setMonth] = useState<string>(existing?.month ?? "");
  const [win, setWin] = useState<MonthWindow>(existing?.window ?? "any");
  const [length, setLength] = useState<TripLength | null>(lengthFromDuration(fields.durationMin, fields.durationMax));
  const [destName, setDestName] = useState<string | null>(null);
  const [matchCount, setMatchCount] = useState(0);

  useEffect(() => {
    if (!fields.destinationSlug) return;
    let cancelled = false;
    getDestinations()
      .then((rows) => {
        if (!cancelled) setDestName(rows.find((d) => d.slug === fields.destinationSlug)?.name ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [fields.destinationSlug]);

  const range = month ? windowRange(month, win) : null;
  const area = areaForDestination(destName, fields.destinationSlug);
  const monthNum = month ? Number(month.split("-")[1]) : null;
  const valid = !!range && !!length;

  function pick(nextMonth: string, nextWin: MonthWindow, nextLength: TripLength | null) {
    setMonth(nextMonth);
    setWin(nextWin);
    setLength(nextLength);
    const r = nextMonth ? windowRange(nextMonth, nextWin) : null;
    const l = LENGTHS.find((x) => x.value === nextLength);
    update({
      availabilityStart: r?.start ?? "",
      availabilityEnd: r?.end ?? "",
      durationMin: l?.min ?? null,
      durationMax: l?.max ?? null,
    });
  }

  function handleContinue() {
    if (!valid) return;
    markStepComplete("dates");
    onContinue();
  }

  const chip = (on: boolean, disabled = false) =>
    `rounded-2xl px-3 py-2.5 text-left transition-all ${
      disabled
        ? "cursor-not-allowed bg-surface-tint text-text-faint"
        : on
          ? "bg-primary text-white shadow-[0_8px_20px_-10px_oklch(52%_0.18_255/0.8)]"
          : "bg-surface-tint text-text-secondary hover:bg-surface-hover"
    }`;

  return (
    <StepShell
      step="dates"
      title="When do you want to go?"
      subtitle="Pick a month — not an exact date. Your group agrees on the exact dates together once people join."
      onBack={onBack}
      onContinue={handleContinue}
      continueDisabled={!valid}
      continueLabel={matchCount > 0 ? "Create my own instead" : "Continue"}
      hasUnsavedInput={!!month || !!length}
    >
      <div className="mb-6">
        <p className="mb-2 text-[11px] font-bold tracking-wide text-text-tertiary">MONTH</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {months.map((m) => {
            const seasonal = area ? area.bestMonths.includes(m.month) : false;
            return (
              <button
                type="button"
                key={m.value}
                onClick={() => pick(m.value, windowRange(m.value, win) ? win : "any", length)}
                aria-pressed={month === m.value}
                className={chip(month === m.value)}
              >
                <span className="block text-[14px] font-bold">{m.short}</span>
                <span className="block text-[10.5px] opacity-80">
                  {m.year}
                  {seasonal ? " · in season" : ""}
                </span>
              </button>
            );
          })}
        </div>
        {area && monthNum && (
          <p className={`mt-2 text-[12px] font-semibold ${inSeason(area, monthNum) ? "text-trust-fg" : "text-[oklch(55%_0.15_60)]"}`}>
            {inSeason(area, monthNum)
              ? `👍 Good time for ${area.name}${monthNum === 12 ? " — late December is New Year season, the busiest weeks" : ""}.`
              : `⚠️ ${area.name} is usually off-season in this month — fewer people travel then.`}
          </p>
        )}
      </div>

      <div className="mb-6">
        <p className="mb-2 text-[11px] font-bold tracking-wide text-text-tertiary">WHICH PART OF THE MONTH?</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {WINDOWS.map((w) => {
            const disabled = !!month && !windowRange(month, w.value);
            return (
              <button
                type="button"
                key={w.value}
                disabled={disabled || !month}
                onClick={() => pick(month, w.value, length)}
                aria-pressed={win === w.value}
                className={chip(win === w.value && !!month, disabled || !month)}
              >
                <span className="block text-[13.5px] font-bold">{w.label}</span>
                <span className="block text-[10.5px] opacity-80">{disabled ? "Already passed" : w.hint}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11.5px] text-text-tertiary">“Any time” matches the most people.</p>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-bold tracking-wide text-text-tertiary">HOW LONG?</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {LENGTHS.map((l) => (
            <button
              type="button"
              key={l.value}
              onClick={() => pick(month, win, l.value)}
              aria-pressed={length === l.value}
              className={chip(length === l.value)}
            >
              <span className="block text-[13.5px] font-bold">{l.label}</span>
              <span className="block text-[10.5px] opacity-80">{l.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <SimilarGroups destinationName={destName} start={range?.start ?? null} end={range?.end ?? null} onCount={setMatchCount} />
    </StepShell>
  );
}
