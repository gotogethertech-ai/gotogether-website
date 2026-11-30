"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { IndiaMap, type MapPin } from "@/components/journey/IndiaMap";
import { createClient } from "@/lib/supabase/client";
import { fetchJourney, summarizeJourney, PLACE_KINDS, INDIAN_STATES, type JourneyPlace } from "@/lib/journey";
import { addBucket, addVisited, listBucket, listVisited, removeBucket, removeVisited, type BucketItem, type VisitedPlace } from "@/lib/real-journey";
import { getDestinations, type AdminDestinationRow } from "@/lib/admin/data";

/**
 * Personal travel journey: real stats, India map, trips-per-year bars,
 * places visited (GoTogether trips + self-reported) and bucket list.
 * `editable` = the owner's own dashboard (add/remove, share card).
 */
export function JourneyDashboard({
  userId,
  firstName,
  initialPlaces,
  editable,
}: {
  userId: string;
  firstName: string;
  initialPlaces: JourneyPlace[];
  editable: boolean;
}) {
  const [places, setPlaces] = useState<JourneyPlace[]>(initialPlaces);
  const [bucket, setBucket] = useState<BucketItem[]>([]);
  const [selfRows, setSelfRows] = useState<VisitedPlace[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [destinations, setDestinations] = useState<AdminDestinationRow[]>([]);

  const refresh = useCallback(async () => {
    const [j, b, v] = await Promise.all([
      fetchJourney(createClient(), userId),
      listBucket(userId),
      editable ? listVisited(userId) : Promise.resolve([] as VisitedPlace[]),
    ]);
    setPlaces(j.places);
    setBucket(b.items);
    setSelfRows(v);
    setUnavailable(j.unavailable || b.unavailable);
  }, [userId, editable]);

  useEffect(() => {
    Promise.resolve().then(refresh);
    if (editable) getDestinations().then(setDestinations).catch(() => undefined);
  }, [refresh, editable]);

  const summary = useMemo(() => summarizeJourney(places), [places]);
  const stateCounts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const p of places) if (p.state) out[p.state] = (out[p.state] ?? 0) + 1;
    return out;
  }, [places]);
  const pins: MapPin[] = useMemo(() => {
    const seen = new Set<string>();
    const out: MapPin[] = [];
    for (const p of places) {
      const k = p.placeName.toLowerCase();
      if (p.latitude === null || p.longitude === null || seen.has(k)) continue;
      seen.add(k);
      out.push({ name: p.placeName, lat: p.latitude, lng: p.longitude, kind: "visited" });
    }
    for (const b of bucket) {
      if (b.latitude === null || b.longitude === null || seen.has(b.place_name.toLowerCase())) continue;
      out.push({ name: b.place_name, lat: Number(b.latitude), lng: Number(b.longitude), kind: "bucket" });
    }
    return out;
  }, [places, bucket]);

  const tiles = [
    { label: "Trips completed", value: summary.trips, emoji: "🧳" },
    { label: "Places explored", value: summary.places, emoji: "📍" },
    { label: "States & UTs", value: summary.states, emoji: "🗺️" },
    { label: "Mountains", value: summary.byKind.mountain ?? 0, emoji: "🏔️" },
    { label: "Beaches", value: summary.byKind.beach ?? 0, emoji: "🏖️" },
    { label: "Cities & heritage", value: (summary.byKind.city ?? 0) + (summary.byKind.heritage ?? 0), emoji: "🏰" },
  ];

  const selfIdByName = new Map(selfRows.map((r) => [r.place_name.toLowerCase(), r.id]));

  return (
    <div className="flex flex-col gap-8">
      {unavailable && (
        <p className="rounded-2xl bg-surface-tint px-5 py-4 text-[13px] text-text-tertiary">
          Places, the map and bucket lists are launching soon. Trips you complete on GoTogether will appear here automatically.
        </p>
      )}

      {/* Stat tiles */}
      <section aria-label="Travel stats" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl bg-[linear-gradient(160deg,oklch(97%_0.02_255),oklch(99%_0.005_255))] px-4 py-4 ring-1 ring-border-divider">
            <div className="text-[20px]" aria-hidden>{t.emoji}</div>
            <div className="mt-1 font-display text-[28px] leading-none font-bold tabular-nums">{t.value}</div>
            <div className="mt-1 text-[12px] font-medium text-text-muted">{t.label}</div>
          </div>
        ))}
      </section>

      {/* Map */}
      <section className="rounded-[24px] bg-surface p-5 ring-1 ring-border sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-[18px] font-bold">{editable ? "Your India map" : `${firstName}'s India map`}</h2>
            <p className="text-[12.5px] text-text-muted">
              {summary.states > 0
                ? `${summary.states} state${summary.states === 1 ? "" : "s"} · ${summary.stateNames.join(", ")}`
                : editable
                  ? "Complete a trip or add a place you've been to start colouring the map."
                  : "No places yet."}
            </p>
          </div>
          {editable && summary.places > 0 && (
            <a
              href={`/api/travel-card/${userId}`}
              download="my-gotogether-journey.png"
              className="rounded-full bg-accent px-4 py-2 text-[13px] font-bold text-white hover:brightness-105"
            >
              📤 Share my travel card
            </a>
          )}
        </div>
        <IndiaMap visitedStates={stateCounts} pins={pins} />
      </section>

      {/* Trips per year — single series, so no legend; values labelled. */}
      {summary.byYear.length > 1 && (
        <section className="rounded-[24px] bg-surface p-5 ring-1 ring-border sm:p-6">
          <h2 className="mb-1 font-display text-[18px] font-bold">Places per year</h2>
          <p className="mb-4 text-[12.5px] text-text-muted">How the journey has grown since {summary.firstYear}.</p>
          <YearBars data={summary.byYear} />
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Places visited */}
        <section className="rounded-[24px] bg-surface p-5 ring-1 ring-border sm:p-6">
          <h2 className="mb-3 font-display text-[18px] font-bold">Places {editable ? "I've" : `${firstName} has`} been</h2>
          {places.length === 0 ? (
            <p className="text-[13px] text-text-muted">Nothing yet.</p>
          ) : (
            <ul className="divide-y divide-border-divider">
              {places.map((p, i) => {
                const selfId = p.source === "self" ? selfIdByName.get(p.placeName.toLowerCase()) : undefined;
                return (
                  <li key={`${p.placeName}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold">
                        {p.placeName}
                        {p.state && p.state !== p.placeName && <span className="font-normal text-text-muted"> · {p.state}</span>}
                      </p>
                      <p className="text-[11.5px] text-text-muted">
                        {p.source === "trip" ? (
                          <>
                            ✓ GoTogether trip{p.role === "organizer" ? " (organiser)" : ""}
                            {p.tripTitle ? ` — ${p.tripTitle}` : ""}
                          </>
                        ) : (
                          "Self-reported"
                        )}
                        {p.visitedOn ? ` · ${new Date(`${p.visitedOn}T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}` : ""}
                      </p>
                    </div>
                    {editable && selfId && (
                      <button
                        onClick={async () => {
                          if (!window.confirm(`Remove ${p.placeName}?`)) return;
                          await removeVisited(selfId);
                          refresh();
                        }}
                        className="flex-none rounded-full px-2.5 py-1 text-[12px] font-semibold text-text-muted hover:bg-surface-hover hover:text-danger"
                        aria-label={`Remove ${p.placeName}`}
                      >
                        ✕
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {editable && !unavailable && <AddVisitedForm userId={userId} destinations={destinations} onAdded={refresh} />}
        </section>

        {/* Bucket list */}
        <section className="rounded-[24px] bg-[linear-gradient(160deg,oklch(97%_0.03_60),oklch(99%_0.01_60))] p-5 ring-1 ring-[oklch(90%_0.04_60)] sm:p-6">
          <h2 className="mb-3 font-display text-[18px] font-bold">⭐ Bucket list</h2>
          {bucket.length === 0 ? (
            <p className="text-[13px] text-text-muted">{editable ? "Where do you dream of going next?" : "Nothing on the list yet."}</p>
          ) : (
            <ul className="space-y-2">
              {bucket.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-2.5 ring-1 ring-[oklch(92%_0.03_60)]">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold">{b.place_name}</p>
                    {b.state && <p className="text-[11.5px] text-text-muted">{b.state}</p>}
                  </div>
                  <div className="flex flex-none items-center gap-1.5">
                    <Link
                      href={`/travel-partners?destination=${encodeURIComponent(b.place_name)}`}
                      className="rounded-full bg-primary px-3 py-1.5 text-[11.5px] font-bold text-white hover:bg-primary-hover"
                    >
                      Find partners
                    </Link>
                    <Link
                      href={`/explore?destination=${encodeURIComponent(b.place_name)}`}
                      className="hidden rounded-full bg-surface-tint px-3 py-1.5 text-[11.5px] font-bold text-text-secondary sm:inline-block"
                    >
                      Trips
                    </Link>
                    {editable && (
                      <button
                        onClick={async () => {
                          await removeBucket(b.id);
                          refresh();
                        }}
                        aria-label={`Remove ${b.place_name}`}
                        className="rounded-full px-2 py-1 text-[12px] text-text-muted hover:text-danger"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {editable && !unavailable && <AddBucketForm userId={userId} destinations={destinations} onAdded={refresh} />}
        </section>
      </div>
    </div>
  );
}

function YearBars({ data }: { data: { year: number; count: number }[] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="flex h-[160px] items-end gap-2 border-b border-border-divider" role="list" aria-label="Places per year">
      {data.map((d) => (
        <div
          key={d.year}
          role="listitem"
          aria-label={`${d.year}: ${d.count}`}
          className="relative flex h-full flex-1 cursor-default flex-col items-center justify-end"
          onMouseEnter={() => setHover(d.year)}
          onMouseLeave={() => setHover(null)}
        >
          {hover === d.year && (
            <span className="absolute -top-1 rounded-md bg-text-primary px-2 py-0.5 text-[11px] font-semibold text-white">
              {d.count} place{d.count === 1 ? "" : "s"}
            </span>
          )}
          <span className="mb-1 text-[11px] font-semibold text-text-secondary tabular-nums">{d.count}</span>
          <div
            className="w-full max-w-[36px] rounded-t-[4px] bg-primary transition-opacity"
            style={{ height: `${(d.count / max) * 100}%`, minHeight: 4, opacity: hover === null || hover === d.year ? 1 : 0.55 }}
          />
          <span className="absolute -bottom-6 text-[11px] text-text-muted">{d.year}</span>
        </div>
      ))}
    </div>
  );
}

function AddVisitedForm({ userId, destinations, onAdded }: { userId: string; destinations: AdminDestinationRow[]; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [state, setState] = useState("");
  const [kinds, setKinds] = useState<string[]>([]);
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const match = destinations.find((d) => d.name.toLowerCase() === name.trim().toLowerCase()) ?? null;

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="mt-4 w-full rounded-full bg-surface-tint py-2.5 text-[13px] font-bold text-text-secondary hover:bg-surface-hover">
        + Add a place I&apos;ve been
      </button>
    );

  return (
    <form
      className="mt-4 space-y-3 rounded-2xl bg-surface-alt p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim().length < 2) return setError("Enter a place name.");
        if (!match && !state) return setError("Pick the state so it shows on your map.");
        setBusy(true);
        setError(null);
        const res = await addVisited(userId, { placeName: name, dest: match, state: state || null, kinds, visitedOn: date || null });
        setBusy(false);
        if (res.error) return setError(res.error);
        setName("");
        setState("");
        setKinds([]);
        setDate("");
        setOpen(false);
        onAdded();
      }}
    >
      <input
        list="jd-destinations"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Place (e.g. Spiti Valley, Hampi)"
        maxLength={80}
        className="w-full rounded-xl border border-border-input bg-white px-3 py-2.5 text-[13px] outline-none focus:border-primary"
      />
      <datalist id="jd-destinations">
        {destinations.map((d) => (
          <option key={d.id} value={d.name} />
        ))}
      </datalist>
      {!match && (
        <select value={state} onChange={(e) => setState(e.target.value)} className="w-full rounded-xl border border-border-input bg-white px-3 py-2.5 text-[13px]">
          <option value="">State / UT…</option>
          {INDIAN_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      )}
      {!match && (
        <div className="flex flex-wrap gap-1.5">
          {PLACE_KINDS.slice(0, 8).map((k) => {
            const on = kinds.includes(k.value);
            return (
              <button
                type="button"
                key={k.value}
                onClick={() => setKinds((v) => (on ? v.filter((x) => x !== k.value) : [...v, k.value]))}
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${on ? "bg-primary text-white" : "bg-white text-text-secondary ring-1 ring-border"}`}
              >
                {k.emoji} {k.label}
              </button>
            );
          })}
        </div>
      )}
      <label className="block text-[12px] font-semibold text-text-secondary">
        When (optional)
        <input type="month" value={date ? date.slice(0, 7) : ""} onChange={(e) => setDate(e.target.value ? `${e.target.value}-01` : "")} className="mt-1 w-full rounded-xl border border-border-input bg-white px-3 py-2 text-[13px]" />
      </label>
      <p className="text-[11px] text-text-muted">Shown on your profile as “self-reported”.</p>
      {error && <p className="text-[12px] font-semibold text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="flex-1 rounded-full bg-primary py-2.5 text-[13px] font-bold text-white disabled:opacity-60">
          {busy ? "Adding…" : "Add place"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-full px-4 text-[13px] font-semibold text-text-tertiary">
          Cancel
        </button>
      </div>
    </form>
  );
}

function AddBucketForm({ userId, destinations, onAdded }: { userId: string; destinations: AdminDestinationRow[]; onAdded: () => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const match = destinations.find((d) => d.name.toLowerCase() === name.trim().toLowerCase()) ?? null;
  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim().length < 2) return;
        setBusy(true);
        setError(null);
        const res = await addBucket(userId, name, match);
        setBusy(false);
        if (res.error) return setError(res.error);
        setName("");
        onAdded();
      }}
    >
      <div className="flex-1">
        <input
          list="jd-bucket-destinations"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add a dream destination"
          maxLength={80}
          className="w-full rounded-full border border-border-input bg-white px-4 py-2.5 text-[13px] outline-none focus:border-accent"
        />
        <datalist id="jd-bucket-destinations">
          {destinations.map((d) => (
            <option key={d.id} value={d.name} />
          ))}
        </datalist>
        {error && <p className="mt-1 text-[12px] font-semibold text-danger">{error}</p>}
      </div>
      <button type="submit" disabled={busy} className="flex-none rounded-full bg-accent px-5 text-[13px] font-bold text-white disabled:opacity-60">
        Add
      </button>
    </form>
  );
}
