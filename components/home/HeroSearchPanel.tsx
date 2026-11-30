"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { SearchIcon } from "@/components/icons";
import { getDestinations, type AdminDestinationRow } from "@/lib/admin/data";

type Mode = "trips" | "partners";

function nextMonths(count: number): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const d = new Date();
  d.setDate(1);
  for (let i = 0; i < count; i++) {
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-IN", { month: "short", year: i === 0 || d.getMonth() === 0 ? "numeric" : undefined });
    out.push({ value, label });
    d.setMonth(d.getMonth() + 1);
  }
  return out;
}

/**
 * Hero search: Where (curated destination list) + When (month), with a
 * Trips / Travel partners toggle. Routes to /explore or /travel-partners
 * with ?destination=&month= — both pages filter on those params.
 */
export function HeroSearchPanel() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("trips");
  const [destinations, setDestinations] = useState<AdminDestinationRow[]>([]);
  const [open, setOpen] = useState(false);
  const [destination, setDestination] = useState("");
  const [month, setMonth] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const months = useMemo(() => nextMonths(12), []);

  useEffect(() => {
    let cancelled = false;
    getDestinations()
      .then((rows) => {
        if (!cancelled) setDestinations(rows.filter((r) => r.is_active !== false));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function go(dest = destination) {
    const params = new URLSearchParams();
    if (dest) params.set("destination", dest);
    if (month) params.set("month", month);
    const base = mode === "trips" ? "/explore" : "/travel-partners";
    const qs = params.toString();
    router.push(qs ? `${base}?${qs}` : base);
  }

  return (
    <div ref={ref} className="w-full max-w-[640px]">
      <div role="tablist" aria-label="Search for" className="mb-3 inline-flex rounded-full bg-white/15 p-1 backdrop-blur-md">
        {(
          [
            ["trips", "Find trips"],
            ["partners", "Find travel partners"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors ${
              mode === m ? "bg-white text-text-primary shadow" : "text-white/90 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
        className="relative flex flex-col gap-1 rounded-[22px] bg-white p-1.5 shadow-[0_24px_60px_-20px_oklch(10%_0.03_255/0.6)] sm:flex-row sm:items-center sm:rounded-full"
      >
        <div className="relative flex-1">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="listbox"
            aria-expanded={open}
            className="flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-left hover:bg-surface-hover"
          >
            <SearchIcon size={18} className="flex-none text-primary" />
            <span className="min-w-0">
              <span className="block text-[10.5px] font-bold tracking-wide text-text-muted uppercase">Where</span>
              <span className={`block truncate text-[14px] ${destination ? "font-semibold text-text-primary" : "text-text-muted"}`}>
                {destination || "Any destination"}
              </span>
            </span>
          </button>
          {open && (
            <ul
              role="listbox"
              aria-label="Destinations"
              className="absolute top-[calc(100%+8px)] left-0 z-30 max-h-[300px] w-full min-w-[260px] overflow-y-auto rounded-2xl border border-border bg-surface p-1.5 shadow-[0_16px_40px_-12px_oklch(20%_0.02_255/0.3)]"
            >
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={!destination}
                  onClick={() => {
                    setDestination("");
                    setOpen(false);
                  }}
                  className="w-full rounded-xl px-3 py-2 text-left text-[13.5px] hover:bg-surface-hover"
                >
                  Any destination
                </button>
              </li>
              {destinations.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={destination === d.name}
                    onClick={() => {
                      setDestination(d.name);
                      setOpen(false);
                    }}
                    className="w-full rounded-xl px-3 py-2 text-left text-[13.5px] hover:bg-surface-hover aria-selected:font-semibold aria-selected:text-primary"
                  >
                    {d.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="hidden h-8 w-px bg-border sm:block" />

        <label className="flex flex-1 items-center gap-3 rounded-full px-4 py-2.5 hover:bg-surface-hover">
          <span aria-hidden className="text-[17px]">🗓️</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10.5px] font-bold tracking-wide text-text-muted uppercase">When</span>
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-label="Travel month"
              className="block w-full cursor-pointer appearance-none bg-transparent text-[14px] font-semibold text-text-primary outline-none"
            >
              <option value="">Any time</option>
              {months.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </span>
        </label>

        <button
          type="submit"
          className="flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3.5 text-[14px] font-bold text-white transition-transform hover:scale-[1.02] hover:brightness-105 active:scale-[0.98]"
        >
          <SearchIcon size={16} className="text-white" />
          Search
        </button>
      </form>
    </div>
  );
}
