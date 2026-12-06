"use client";

import { useMemo, useState } from "react";
import { LENGTHS, WINDOWS, lengthFromDuration, readMonthWindow, upcomingMonths, windowRange, type MonthWindow, type TripLength } from "@/lib/areas";

/** Compact month + part-of-month + length picker (host Edit trip). */
export function MonthWindowPicker({
  start,
  end,
  durationMin,
  durationMax,
  onChange,
}: {
  start: string | null;
  end: string | null;
  durationMin: number | null;
  durationMax: number | null;
  onChange: (v: { start: string; end: string; durationMin: number; durationMax: number }) => void;
}) {
  const months = useMemo(() => upcomingMonths(12), []);
  const existing = readMonthWindow(start, end);
  const [month, setMonth] = useState(existing?.month ?? months[0].value);
  const [win, setWin] = useState<MonthWindow>(existing?.window ?? "any");
  const [length, setLength] = useState<TripLength>(lengthFromDuration(durationMin, durationMax) ?? "short");

  function emit(m: string, w: MonthWindow, l: TripLength) {
    const r = windowRange(m, w) ?? windowRange(m, "any");
    const len = LENGTHS.find((x) => x.value === l)!;
    if (r) onChange({ start: r.start, end: r.end, durationMin: len.min, durationMax: len.max });
  }

  const sel = "w-full rounded-xl border-[1.5px] border-border-input bg-white px-3.5 py-3 text-sm outline-none focus:border-primary font-sans";
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="text-[11px] font-semibold text-text-tertiary">
        Month
        <select
          className={`mt-1 ${sel}`}
          value={month}
          onChange={(e) => {
            const w = windowRange(e.target.value, win) ? win : "any";
            setMonth(e.target.value);
            setWin(w);
            emit(e.target.value, w, length);
          }}
        >
          {months.map((m) => (
            <option key={m.value} value={m.value}>
              {m.long}
            </option>
          ))}
        </select>
      </label>
      <label className="text-[11px] font-semibold text-text-tertiary">
        Part of month
        <select
          className={`mt-1 ${sel}`}
          value={win}
          onChange={(e) => {
            const w = e.target.value as MonthWindow;
            setWin(w);
            emit(month, w, length);
          }}
        >
          {WINDOWS.map((w) => (
            <option key={w.value} value={w.value} disabled={!windowRange(month, w.value)}>
              {w.label} ({w.hint})
            </option>
          ))}
        </select>
      </label>
      <label className="text-[11px] font-semibold text-text-tertiary">
        Length
        <select
          className={`mt-1 ${sel}`}
          value={length}
          onChange={(e) => {
            const l = e.target.value as TripLength;
            setLength(l);
            emit(month, win, l);
          }}
        >
          {LENGTHS.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label} ({l.hint})
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
