"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useTripRelationship } from "@/lib/trip-relationship";
import { PlanningProgress } from "@/components/planning/PlanningProgress";
import { SmartImage } from "@/components/ui/SmartImage";
import { computePlanningStatus, type PlanningSignals } from "@/lib/planning";
import {
  addItineraryItem,
  addPollOption,
  applyBudget,
  closePoll,
  createPoll,
  deleteItineraryItem,
  deletePoll,
  getItinerary,
  getParticipation,
  getPolls,
  getSignals,
  setMilestone,
  setParticipation,
  vote,
  type ItineraryItem,
  type Participation,
  type Poll,
} from "@/lib/real-planning";

type Tab = "progress" | "polls" | "people" | "itinerary";

/**
 * "Plan together" — private planning space for a community trip's
 * organiser and accepted members: automatic progress, group polls
 * (budget + any question), who's in, and a shared itinerary that can be
 * sent to WhatsApp. Hidden from everyone else.
 */
export function PlanTogether({ tripId, organizerId, tripTitle }: { tripId: string; organizerId: string; tripTitle: string }) {
  const { user } = useAuth();
  const relationship = useTripRelationship(tripId);
  const isHost = relationship === "host";
  const isParticipant = relationship === "host" || relationship === "member";
  const [tab, setTab] = useState<Tab>("progress");
  const [signals, setSignals] = useState<PlanningSignals | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [people, setPeople] = useState<Participation[]>([]);
  const [items, setItems] = useState<ItineraryItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || !isParticipant) return;
    const [sig, p, part, it] = await Promise.all([
      getSignals([tripId]),
      getPolls(tripId, user.id),
      getParticipation(tripId, organizerId),
      getItinerary(tripId),
    ]);
    setUnavailable(sig.unavailable);
    setSignals(sig.signals[0] ?? null);
    setPolls(p);
    setPeople(part);
    setItems(it);
  }, [user, isParticipant, tripId, organizerId]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const status = useMemo(() => (signals ? computePlanningStatus(signals) : null), [signals]);

  async function run(fn: () => Promise<string | null>) {
    setError(null);
    const err = await fn();
    if (err) setError(err);
    await load();
  }

  if (!isParticipant) {
    if (relationship === "none" || relationship === "pending") {
      return (
        <p className="rounded-2xl bg-surface-tint px-4 py-3 text-[12.5px] text-text-tertiary">
          🔒 Once you&apos;re in the group you&apos;ll plan together here — polls for dates and budget, who&apos;s
          confirmed, and a shared itinerary.
        </p>
      );
    }
    return null;
  }
  if (unavailable) {
    return <p className="text-[12.5px] text-text-tertiary">Group planning is launching soon.</p>;
  }
  if (!status || !user) return <div className="h-32 rounded-2xl skeleton" />;

  const tabs: [Tab, string][] = [
    ["progress", "Progress"],
    ["polls", `Polls${polls.filter((p) => p.status === "open").length ? ` (${polls.filter((p) => p.status === "open").length})` : ""}`],
    ["people", `Who's in (${people.filter((p) => p.status === "in").length}/${people.length})`],
    ["itinerary", "Itinerary"],
  ];

  return (
    <div>
      <div role="tablist" aria-label="Plan together" className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`flex-none rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors ${
              tab === k ? "bg-primary text-white" : "bg-surface-tint text-text-secondary hover:bg-surface-hover"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {error && <p className="mb-3 rounded-xl bg-[oklch(97%_0.02_25)] px-3 py-2 text-[12.5px] font-semibold text-danger">{error}</p>}

      {tab === "progress" && (
        <div>
          <PlanningProgress status={status} tripId={tripId} variant="full" />
          {isHost && (
            <div className="mt-4 rounded-2xl bg-surface-alt p-3">
              <p className="mb-2 text-[11.5px] font-bold tracking-wide text-text-muted uppercase">Organiser checklist</p>
              {(
                [
                  ["budget_agreed", "Budget agreed", signals!.budget_agreed],
                  ["transport_booked", "Travel booked", signals!.transport_booked],
                  ["stay_booked", "Stay booked", signals!.stay_booked],
                ] as const
              ).map(([key, label, on]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2.5 py-1 text-[13px]">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={(e) => run(() => setMilestone(tripId, { [key]: e.target.checked }))}
                    className="h-4 w-4 accent-[oklch(52%_0.18_255)]"
                  />
                  {label}
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "polls" && <PollsTab polls={polls} userId={user.id} isHost={isHost} tripId={tripId} run={run} />}
      {tab === "people" && <PeopleTab people={people} userId={user.id} tripId={tripId} run={run} />}
      {tab === "itinerary" && (
        <ItineraryTab items={items} userId={user.id} isHost={isHost} tripId={tripId} tripTitle={tripTitle} run={run} />
      )}
    </div>
  );
}

type Run = (fn: () => Promise<string | null>) => Promise<void>;
const field = "w-full rounded-xl border border-border-input bg-white px-3 py-2 text-[13px] outline-none focus:border-primary";

function PollsTab({ polls, userId, isHost, tripId, run }: { polls: Poll[]; userId: string; isHost: boolean; tripId: string; run: Run }) {
  const [creating, setCreating] = useState<null | "budget" | "custom">(null);
  const [question, setQuestion] = useState("");
  const [opts, setOpts] = useState<{ label: string; min: string; max: string }[]>([
    { label: "", min: "", max: "" },
    { label: "", min: "", max: "" },
  ]);
  const [newOption, setNewOption] = useState<Record<string, string>>({});

  function reset() {
    setCreating(null);
    setQuestion("");
    setOpts([
      { label: "", min: "", max: "" },
      { label: "", min: "", max: "" },
    ]);
  }

  async function submit() {
    const isBudget = creating === "budget";
    const list = opts
      .map((o) => {
        const min = o.min ? Number(o.min) : null;
        const max = o.max ? Number(o.max) : null;
        const label = isBudget ? (min && max ? `₹${min.toLocaleString("en-IN")} – ₹${max.toLocaleString("en-IN")}` : min ? `₹${min.toLocaleString("en-IN")}` : "") : o.label;
        return { label, min, max };
      })
      .filter((o) => o.label);
    if (list.length < 2) return;
    await run(() => createPoll(tripId, userId, isBudget ? "budget" : "custom", question || (isBudget ? "What budget per person works for you?" : ""), list));
    reset();
  }

  return (
    <div>
      {!creating && (
        <div className="mb-4 flex flex-wrap gap-2">
          {isHost && (
            <button onClick={() => setCreating("budget")} className="rounded-full bg-primary px-4 py-2 text-[12.5px] font-bold text-white">
              💰 Budget poll
            </button>
          )}
          <button onClick={() => setCreating("custom")} className="rounded-full bg-surface-tint px-4 py-2 text-[12.5px] font-bold text-text-secondary hover:bg-surface-hover">
            ❓ Ask the group
          </button>
          <p className="w-full text-[11.5px] text-text-muted">Dates are agreed in the date poll above.</p>
        </div>
      )}

      {creating && (
        <div className="mb-4 space-y-2 rounded-2xl bg-surface-alt p-3">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value.slice(0, 140))}
            placeholder={creating === "budget" ? "What budget per person works for you?" : "e.g. Train or Volvo bus?"}
            className={field}
          />
          {opts.map((o, i) =>
            creating === "budget" ? (
              <div key={i} className="flex gap-2">
                <input inputMode="numeric" placeholder="From ₹" value={o.min} onChange={(e) => setOpts((x) => x.map((y, j) => (j === i ? { ...y, min: e.target.value.replace(/\D/g, "") } : y)))} className={field} />
                <input inputMode="numeric" placeholder="To ₹" value={o.max} onChange={(e) => setOpts((x) => x.map((y, j) => (j === i ? { ...y, max: e.target.value.replace(/\D/g, "") } : y)))} className={field} />
              </div>
            ) : (
              <input key={i} placeholder={`Option ${i + 1}`} value={o.label} onChange={(e) => setOpts((x) => x.map((y, j) => (j === i ? { ...y, label: e.target.value.slice(0, 80) } : y)))} className={field} />
            )
          )}
          <div className="flex flex-wrap gap-2">
            {opts.length < 6 && (
              <button onClick={() => setOpts((x) => [...x, { label: "", min: "", max: "" }])} className="text-[12.5px] font-semibold text-primary">
                + Add option
              </button>
            )}
            <span className="flex-1" />
            <button onClick={reset} className="rounded-full px-3 py-1.5 text-[12.5px] font-semibold text-text-tertiary">
              Cancel
            </button>
            <button onClick={submit} className="rounded-full bg-primary px-4 py-1.5 text-[12.5px] font-bold text-white">
              Post poll
            </button>
          </div>
        </div>
      )}

      {polls.length === 0 ? (
        <p className="text-[12.5px] text-text-muted">No polls yet.</p>
      ) : (
        <ul className="space-y-3">
          {polls.map((p) => {
            const max = Math.max(1, ...p.options.map((o) => o.votes));
            const canManage = isHost || p.created_by === userId;
            return (
              <li key={p.id} className="rounded-2xl p-3 ring-1 ring-border-divider">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <p className="text-[13.5px] font-bold">
                    {p.kind === "budget" ? "💰 " : "❓ "}
                    {p.question}
                  </p>
                  <span className={`flex-none rounded-full px-2 py-0.5 text-[10.5px] font-bold ${p.status === "open" ? "bg-trust-bg text-trust-fg" : "bg-surface-tint text-text-muted"}`}>
                    {p.status === "open" ? "Open" : p.applied_option_id ? "Applied" : "Closed"}
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {p.options.map((o) => {
                    const mine = p.myVote === o.id;
                    const applied = p.applied_option_id === o.id;
                    return (
                      <li key={o.id}>
                        <button
                          disabled={p.status !== "open"}
                          onClick={() => run(() => vote(p.id, o.id, userId, p.myVote))}
                          className={`relative w-full overflow-hidden rounded-xl px-3 py-2 text-left text-[13px] ring-1 ${mine || applied ? "ring-primary" : "ring-border"} disabled:cursor-default`}
                        >
                          <span className="absolute inset-y-0 left-0 bg-tile-blue transition-[width]" style={{ width: `${(o.votes / max) * 100}%` }} aria-hidden />
                          <span className="relative flex items-center justify-between gap-2">
                            <span className="font-semibold">
                              {mine ? "✓ " : ""}
                              {o.label}
                              {applied ? " · applied" : ""}
                            </span>
                            <span className="text-[12px] text-text-muted">{o.votes}</span>
                          </span>
                        </button>
                        {isHost && p.kind === "budget" && p.status === "open" && (
                          <button onClick={() => run(() => applyBudget(o.id))} className="mt-1 text-[11.5px] font-bold text-trust-fg hover:underline">
                            Apply this budget to the trip
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {p.status === "open" && p.kind === "custom" && (
                  <div className="mt-2 flex gap-2">
                    <input
                      value={newOption[p.id] ?? ""}
                      onChange={(e) => setNewOption((x) => ({ ...x, [p.id]: e.target.value.slice(0, 80) }))}
                      placeholder="Suggest another option"
                      className={field}
                    />
                    <button
                      onClick={() => (newOption[p.id] ?? "").trim() && run(async () => {
                        const err = await addPollOption(p.id, userId, newOption[p.id]);
                        if (!err) setNewOption((x) => ({ ...x, [p.id]: "" }));
                        return err;
                      })}
                      className="flex-none rounded-xl bg-surface-tint px-3 text-[12.5px] font-bold text-text-secondary"
                    >
                      Add
                    </button>
                  </div>
                )}
                <div className="mt-2 flex items-center justify-between text-[11.5px] text-text-muted">
                  <span>
                    {p.totalVotes} vote{p.totalVotes === 1 ? "" : "s"} · tap an option to vote, tap again to undo
                  </span>
                  {canManage && (
                    <span className="flex gap-3">
                      {p.status === "open" && (
                        <button onClick={() => run(() => closePoll(p.id))} className="font-semibold hover:text-text-secondary">
                          Close
                        </button>
                      )}
                      <button onClick={() => window.confirm("Delete this poll?") && run(() => deletePoll(p.id))} className="font-semibold hover:text-danger">
                        Delete
                      </button>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function PeopleTab({ people, userId, tripId, run }: { people: Participation[]; userId: string; tripId: string; run: Run }) {
  const me = people.find((p) => p.userId === userId);
  const [note, setNote] = useState(me?.note ?? "");
  const badge = (s: Participation["status"]) =>
    s === "in"
      ? "bg-trust-bg text-trust-fg"
      : s === "maybe"
        ? "bg-[oklch(95%_0.06_80)] text-[oklch(45%_0.12_70)]"
        : s === "out"
          ? "bg-[oklch(96%_0.03_25)] text-danger"
          : "bg-surface-tint text-text-muted";
  const label = (s: Participation["status"]) => (s === "in" ? "✅ In" : s === "maybe" ? "🤔 Maybe" : s === "out" ? "❌ Out" : "No reply");

  return (
    <div>
      <div className="mb-4 rounded-2xl bg-surface-alt p-3">
        <p className="mb-2 text-[13px] font-bold">Are you in?</p>
        <div className="mb-2 flex gap-2">
          {(["in", "maybe", "out"] as const).map((s) => (
            <button
              key={s}
              onClick={() => run(() => setParticipation(tripId, userId, s, note))}
              className={`flex-1 rounded-xl py-2 text-[13px] font-bold ring-1 ${me?.status === s ? "ring-primary " + badge(s) : "bg-white ring-border text-text-secondary"}`}
            >
              {label(s)}
            </button>
          ))}
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, 140))}
          onBlur={() => me?.status && note !== (me.note ?? "") && run(() => setParticipation(tripId, userId, me.status!, note))}
          placeholder="Add a note (e.g. joining from Chandigarh, confirming leave by Friday)"
          className={field}
        />
      </div>
      <ul className="divide-y divide-border-divider">
        {people.map((p) => (
          <li key={p.userId} className="flex items-center gap-3 py-2.5">
            <span className="relative h-9 w-9 flex-none overflow-hidden rounded-full bg-surface-avatar">
              {p.avatarUrl ? (
                <SmartImage src={p.avatarUrl} alt="" fill sizes="36px" className="object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-[13px] font-bold">{p.name.slice(0, 1)}</span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-semibold">
                {p.name}
                {p.isOrganizer ? <span className="font-normal text-text-muted"> · organiser</span> : null}
                {p.userId === userId ? <span className="font-normal text-text-muted"> · you</span> : null}
              </p>
              {p.note && <p className="truncate text-[12px] text-text-muted">“{p.note}”</p>}
            </div>
            <span className={`flex-none rounded-full px-2.5 py-1 text-[11.5px] font-bold ${badge(p.status)}`}>{label(p.status)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ItineraryTab({
  items,
  userId,
  isHost,
  tripId,
  tripTitle,
  run,
}: {
  items: ItineraryItem[];
  userId: string;
  isHost: boolean;
  tripId: string;
  tripTitle: string;
  run: Run;
}) {
  const [day, setDay] = useState(1);
  const [time, setTime] = useState("");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [link, setLink] = useState("");
  const days = Array.from(new Set(items.map((i) => i.day))).sort((a, b) => a - b);

  const shareText = useMemo(() => {
    const lines = [`🧳 ${tripTitle} — group itinerary (GoTogether)`, ""];
    for (const d of days) {
      lines.push(`*Day ${d}*`);
      for (const i of items.filter((x) => x.day === d)) {
        lines.push(`• ${i.time_label ? `${i.time_label} — ` : ""}${i.title}${i.details ? `: ${i.details}` : ""}${i.link ? ` (${i.link})` : ""}`);
      }
      lines.push("");
    }
    lines.push(`Trip page: https://gotogether.in/trips/${tripId}`);
    return lines.join("\n");
  }, [items, days, tripTitle, tripId]);

  return (
    <div>
      {items.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-[#25D366] px-4 py-2 text-[12.5px] font-bold text-white"
          >
            Share on WhatsApp
          </a>
          <button
            onClick={() => navigator.clipboard?.writeText(shareText)}
            className="rounded-full bg-surface-tint px-4 py-2 text-[12.5px] font-bold text-text-secondary hover:bg-surface-hover"
          >
            Copy as text
          </button>
          <p className="w-full text-[11.5px] text-text-muted">Share it with family too, so someone at home knows your plan.</p>
        </div>
      )}

      {items.length === 0 ? (
        <p className="mb-4 text-[12.5px] text-text-muted">No plans yet — add the first one below. Everyone in the group can add.</p>
      ) : (
        <ol className="mb-4 space-y-4">
          {days.map((d) => (
            <li key={d}>
              <p className="mb-1.5 text-[12px] font-bold tracking-wide text-primary uppercase">Day {d}</p>
              <ul className="space-y-1.5 border-l-2 border-dashed border-[oklch(85%_0.05_255)] pl-3">
                {items
                  .filter((i) => i.day === d)
                  .map((i) => (
                    <li key={i.id} className="flex items-start justify-between gap-2 rounded-xl bg-surface-alt px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold">
                          {i.time_label && <span className="text-text-muted">{i.time_label} · </span>}
                          {i.title}
                        </p>
                        {i.details && <p className="text-[12px] text-text-tertiary">{i.details}</p>}
                        {i.link && (
                          <a href={i.link} target="_blank" rel="noopener noreferrer nofollow" className="text-[12px] font-semibold text-primary hover:underline">
                            Open link ↗
                          </a>
                        )}
                        <p className="text-[11px] text-text-faint">added by {i.authorName}</p>
                      </div>
                      {(isHost || i.created_by === userId) && (
                        <button onClick={() => run(() => deleteItineraryItem(i.id))} aria-label="Remove" className="flex-none text-[12px] text-text-muted hover:text-danger">
                          ✕
                        </button>
                      )}
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ol>
      )}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (title.trim().length < 2) return;
          await run(() => addItineraryItem(tripId, userId, { day, time, title, details, link }));
          setTitle("");
          setDetails("");
          setLink("");
          setTime("");
        }}
        className="space-y-2 rounded-2xl bg-surface-alt p-3"
      >
        <p className="text-[13px] font-bold">Add to the plan</p>
        <div className="flex gap-2">
          <select value={day} onChange={(e) => setDay(Number(e.target.value))} className={`${field} w-28 flex-none`} aria-label="Day">
            {Array.from({ length: 14 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                Day {n}
              </option>
            ))}
          </select>
          <input value={time} onChange={(e) => setTime(e.target.value.slice(0, 20))} placeholder="Time (e.g. 9 PM)" className={`${field} w-36 flex-none`} />
          <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} placeholder="What (e.g. Volvo from Kashmere Gate)" className={field} />
        </div>
        <input value={details} onChange={(e) => setDetails(e.target.value.slice(0, 500))} placeholder="Details (optional)" className={field} />
        <div className="flex gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link (optional, https://…)" className={field} />
          <button type="submit" className="flex-none rounded-xl bg-primary px-4 text-[12.5px] font-bold text-white">
            Add
          </button>
        </div>
      </form>
    </div>
  );
}
