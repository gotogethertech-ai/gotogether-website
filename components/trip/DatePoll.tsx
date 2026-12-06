"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useTripRelationship } from "@/lib/trip-relationship";
import { addOption, confirmOption, getPoll, removeOption, setVote, type PollOption } from "@/lib/real-date-poll";
import { todayIso } from "@/lib/areas";

const fmt = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * "Agree the dates" — the organiser proposes up to 4 date options inside
 * the trip's month, members vote for every option that works for them,
 * and the organiser confirms one. Anyone can see which dates are being
 * discussed (helps people decide to join); only the group can vote.
 */
export function DatePoll({
  tripId,
  windowStart,
  windowEnd,
  durationMin,
  confirmed,
}: {
  tripId: string;
  windowStart: string | null;
  windowEnd: string | null;
  durationMin: number | null;
  confirmed: boolean;
}) {
  const { user } = useAuth();
  const router = useRouter();
  const relationship = useTripRelationship(tripId);
  const isHost = relationship === "host";
  const canVote = relationship === "host" || relationship === "member";
  const [options, setOptions] = useState<PollOption[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const minStart = windowStart && windowStart > todayIso() ? windowStart : todayIso();
  const [start, setStart] = useState(minStart);
  const len = Math.max(1, durationMin ?? 3);

  const load = useCallback(async () => {
    const r = await getPoll(tripId);
    setOptions(r.options);
    setUnavailable(r.unavailable);
  }, [tripId]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  async function run(fn: () => Promise<string | null>, refresh = true) {
    setBusy(true);
    setError(null);
    const err = await fn();
    setBusy(false);
    if (err) setError(err);
    else if (refresh) await load();
  }

  if (unavailable || options === null) return null;
  if (confirmed) {
    const c = options.find((o) => o.confirmed);
    if (!c) return null;
    return (
      <div className="rounded-2xl bg-trust-bg px-4 py-3 text-[13px] font-semibold text-trust-fg">
        ✅ Dates agreed by the group: {fmt(c.start)} – {fmt(c.end)}
      </div>
    );
  }
  if (options.length === 0 && !isHost) {
    return (
      <p className="text-[12.5px] text-text-tertiary">
        Exact dates aren&apos;t fixed yet — the group agrees them together once people join.
        {canVote ? " Your organiser will post date options here." : ""}
      </p>
    );
  }

  const maxVotes = Math.max(1, ...options.map((o) => o.votes));

  return (
    <div>
      <p className="mb-3 text-[12.5px] text-text-tertiary">
        {canVote
          ? "Tick every option that works for you. The organiser confirms the dates with the most votes."
          : "The group is choosing between these dates. Join the trip to vote."}
      </p>
      {options.length > 0 && (
        <ul className="space-y-2.5">
          {options.map((o) => (
            <li key={o.id} className="rounded-2xl p-3 ring-1 ring-border-divider">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className={`flex items-center gap-2.5 ${canVote ? "cursor-pointer" : ""}`}>
                  {canVote && (
                    <input
                      type="checkbox"
                      checked={o.viewerVoted}
                      disabled={busy || !user}
                      onChange={(e) => user && run(() => setVote(o.id, user.id, e.target.checked))}
                      className="h-4 w-4 accent-[oklch(52%_0.18_255)]"
                    />
                  )}
                  <span className="text-[13.5px] font-bold">
                    {fmt(o.start)} – {fmt(o.end)}
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-semibold text-text-muted">
                    {o.votes} vote{o.votes === 1 ? "" : "s"}
                  </span>
                  {isHost && (
                    <>
                      <button
                        disabled={busy}
                        onClick={() => {
                          if (window.confirm(`Confirm ${fmt(o.start)} – ${fmt(o.end)} for everyone? Members will be notified.`))
                            run(async () => {
                              const err = await confirmOption(o.id);
                              if (!err) router.refresh();
                              return err;
                            });
                        }}
                        className="rounded-full bg-trust-fg px-3 py-1 text-[11.5px] font-bold text-white hover:opacity-90"
                      >
                        Confirm
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => run(() => removeOption(o.id))}
                        aria-label="Remove option"
                        className="rounded-full px-2 py-1 text-[12px] text-text-muted hover:text-danger"
                      >
                        ✕
                      </button>
                    </>
                  )}
                </div>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-tint">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(o.votes / maxVotes) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {isHost && options.length < 4 && (
        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-2xl bg-surface-alt p-3">
          <label className="text-[11.5px] font-semibold text-text-tertiary">
            Start
            <input
              type="date"
              min={minStart}
              max={windowEnd ?? undefined}
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="mt-1 block rounded-xl border border-border-input bg-white px-3 py-2 text-[13px]"
            />
          </label>
          <span className="pb-2 text-[12.5px] text-text-tertiary">
            → {start ? fmt(addDays(start, len - 1)) : "…"} ({len} day{len === 1 ? "" : "s"})
          </span>
          <button
            disabled={busy || !start || !user}
            onClick={() => user && run(() => addOption(tripId, user.id, start, addDays(start, len - 1)))}
            className="ml-auto rounded-full bg-primary px-4 py-2 text-[12.5px] font-bold text-white disabled:opacity-50"
          >
            + Add date option
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-[12px] font-semibold text-danger">{error}</p>}
    </div>
  );
}
