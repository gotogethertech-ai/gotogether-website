"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import { useAuth } from "@/lib/auth-context";
import { createPlan } from "@/lib/real-travel-plans";
import { TRAVEL_STYLES } from "@/lib/travel-plans";
import { getDestinations, type AdminDestinationRow } from "@/lib/admin/data";
import { bestCoverImage, placeholderForDestination } from "@/lib/stock-photos";

const FLEX = [0, 1, 2, 3, 5, 7];
const todayIso = () => new Date().toISOString().slice(0, 10);

export function NewPlanClient() {
  const { user, isLoggedIn, loading, requireAuth, requireCompleteProfile } = useAuth();
  const router = useRouter();
  const sp = useSearchParams();

  const [destinations, setDestinations] = useState<AdminDestinationRow[]>([]);
  const [destination, setDestination] = useState(sp.get("destination") ?? "");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [flex, setFlex] = useState(2);
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [styles, setStyles] = useState<string[]>([]);
  const [groupSize, setGroupSize] = useState("");
  const [womenOnly, setWomenOnly] = useState(false);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDestinations()
      .then(setDestinations)
      .catch(() => undefined);
  }, []);

  const matched = useMemo(
    () => destinations.find((d) => d.name.toLowerCase() === destination.trim().toLowerCase()) ?? null,
    [destinations, destination]
  );
  const cover = bestCoverImage({ destinationCover: matched?.cover_image_url, destinationName: destination || "Himalaya" });

  const toggleStyle = (v: string) =>
    setStyles((s) => (s.includes(v) ? s.filter((x) => x !== v) : s.length >= 4 ? s : [...s, v]));

  function validate(): string | null {
    if (destination.trim().length < 2) return "Where do you want to go?";
    if (!startDate || !endDate) return "Pick your rough dates.";
    if (startDate < todayIso()) return "Your start date is in the past.";
    if (endDate < startDate) return "End date must be after the start date.";
    const days = (new Date(endDate).getTime() - new Date(startDate).getTime()) / 86_400_000;
    if (days > 60) return "Keep it to 60 days or less.";
    const min = budgetMin ? Number(budgetMin) : null;
    const max = budgetMax ? Number(budgetMax) : null;
    if ((min !== null && (!Number.isFinite(min) || min < 0)) || (max !== null && (!Number.isFinite(max) || max < 0)))
      return "Budget must be a positive number.";
    if (min !== null && max !== null && max < min) return "Max budget should be more than min budget.";
    return null;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validate();
    if (v) return setError(v);
    requireAuth("post your travel plan", () =>
      requireCompleteProfile(async () => {
        if (!user) return;
        setSubmitting(true);
        setError(null);
        const res = await createPlan(user.id, {
          destinationId: matched?.id ?? null,
          destinationName: matched?.name ?? destination.trim(),
          startDate,
          endDate,
          flexibleDays: flex,
          budgetMin: budgetMin ? Math.round(Number(budgetMin)) : null,
          budgetMax: budgetMax ? Math.round(Number(budgetMax)) : null,
          travelStyles: styles,
          groupSizeWanted: groupSize ? Number(groupSize) : null,
          womenOnly: womenOnly && user.gender === "female",
          note,
        });
        setSubmitting(false);
        if (res.error) return setError(res.error);
        router.push("/travel-partners/mine?posted=1");
      })
    );
  }

  const label = "mb-1.5 block text-[12px] font-bold text-text-secondary";
  const input =
    "w-full rounded-xl border-[1.5px] border-border-input bg-white px-3.5 py-3 text-[14px] outline-none focus:border-primary";

  return (
    <div className="mx-auto grid max-w-[1100px] gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_380px]">
      <form onSubmit={submit} className="rounded-[28px] bg-surface p-6 shadow-[0_8px_30px_-16px_oklch(20%_0.03_255/0.25)] ring-1 ring-border sm:p-8">
        <Link href="/travel-partners" className="mb-4 inline-block text-[13px] font-semibold text-text-tertiary hover:text-primary">
          &larr; Travel partners
        </Link>
        <h1 className="font-display text-[28px] leading-tight font-bold tracking-tight">Where do you want to go?</h1>
        <p className="mt-1.5 mb-7 text-[14px] text-text-tertiary">
          Takes 30 seconds. We&apos;ll tell you when someone with overlapping dates posts too.
        </p>

        <div className="space-y-5">
          <div>
            <label htmlFor="np-dest" className={label}>Destination</label>
            <input
              id="np-dest"
              list="np-destinations"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g. Spiti Valley, Goa, Kasol"
              maxLength={80}
              className={input}
            />
            <datalist id="np-destinations">
              {destinations.map((d) => (
                <option key={d.id} value={d.name} />
              ))}
            </datalist>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="np-start" className={label}>From</label>
              <input id="np-start" type="date" min={todayIso()} value={startDate} onChange={(e) => setStartDate(e.target.value)} className={input} />
            </div>
            <div>
              <label htmlFor="np-end" className={label}>To</label>
              <input id="np-end" type="date" min={startDate || todayIso()} value={endDate} onChange={(e) => setEndDate(e.target.value)} className={input} />
            </div>
            <div>
              <label htmlFor="np-flex" className={label}>Flexible by</label>
              <select id="np-flex" value={flex} onChange={(e) => setFlex(Number(e.target.value))} className={input}>
                {FLEX.map((f) => (
                  <option key={f} value={f}>
                    {f === 0 ? "Fixed dates" : `± ${f} day${f === 1 ? "" : "s"}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className={label}>Travel style <span className="font-normal text-text-muted">(up to 4)</span></span>
            <div className="flex flex-wrap gap-2">
              {TRAVEL_STYLES.map((s) => {
                const on = styles.includes(s.value);
                return (
                  <button
                    type="button"
                    key={s.value}
                    onClick={() => toggleStyle(s.value)}
                    aria-pressed={on}
                    className={`rounded-full px-3.5 py-2 text-[13px] font-semibold transition-all ${
                      on ? "bg-primary text-white shadow-[0_6px_16px_-8px_oklch(52%_0.18_255/0.8)]" : "bg-surface-tint text-text-secondary hover:bg-surface-hover"
                    }`}
                  >
                    {s.emoji} {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="np-bmin" className={label}>Budget from (₹)</label>
              <input id="np-bmin" inputMode="numeric" value={budgetMin} onChange={(e) => setBudgetMin(e.target.value.replace(/[^\d]/g, ""))} placeholder="8,000" className={input} />
            </div>
            <div>
              <label htmlFor="np-bmax" className={label}>Budget to (₹)</label>
              <input id="np-bmax" inputMode="numeric" value={budgetMax} onChange={(e) => setBudgetMax(e.target.value.replace(/[^\d]/g, ""))} placeholder="15,000" className={input} />
            </div>
            <div>
              <label htmlFor="np-group" className={label}>Looking for</label>
              <select id="np-group" value={groupSize} onChange={(e) => setGroupSize(e.target.value)} className={input}>
                <option value="">Any number</option>
                <option value="1">1 person</option>
                <option value="2">2 people</option>
                <option value="3">3 people</option>
                <option value="4">4 people</option>
                <option value="6">5–6 people</option>
                <option value="10">A big group</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="np-note" className={label}>A line about you or the trip <span className="font-normal text-text-muted">(optional)</span></label>
            <textarea
              id="np-note"
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 500))}
              rows={3}
              placeholder="e.g. First time in Spiti — want to do the winter circuit, love photography, okay with long drives."
              className={`${input} resize-none`}
            />
            <p className="mt-1 text-right text-[11px] text-text-muted">{note.length}/500</p>
          </div>

          {user?.gender === "female" && (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[oklch(97%_0.02_350)] p-4">
              <input type="checkbox" checked={womenOnly} onChange={(e) => setWomenOnly(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[oklch(55%_0.18_350)]" />
              <span>
                <span className="block text-[13.5px] font-bold">Women-only plan</span>
                <span className="block text-[12.5px] text-text-tertiary">Only women can say they&apos;re interested.</span>
              </span>
            </label>
          )}
        </div>

        {error && <p className="mt-5 rounded-xl bg-[oklch(97%_0.02_25)] px-4 py-3 text-[13px] font-semibold text-danger">{error}</p>}

        <button
          type="submit"
          disabled={submitting || (!isLoggedIn && loading)}
          className="mt-7 w-full rounded-full bg-accent py-3.5 text-[15px] font-bold text-white shadow-[0_12px_28px_-12px_oklch(68%_0.17_45/0.8)] transition-transform hover:scale-[1.01] disabled:opacity-60"
        >
          {submitting ? "Posting…" : isLoggedIn ? "Post my plan" : "Sign in with Google & post"}
        </button>
        <p className="mt-3 text-center text-[11.5px] text-text-muted">
          Your plan shows your first name, age, gender, profile photo and badges. You can close or delete it any time.
        </p>
      </form>

      {/* Live preview */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <p className="mb-3 text-[12px] font-bold tracking-wide text-text-muted uppercase">Preview</p>
        <div className="overflow-hidden rounded-[22px] bg-surface shadow-[0_16px_40px_-20px_oklch(20%_0.04_255/0.4)] ring-1 ring-border">
          <div className="relative h-[180px]">
            <SmartImage
              src={cover}
              alt=""
              fill
              sizes="380px"
              fallbackSrc={placeholderForDestination(destination)}
              className="object-cover"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_30%,oklch(12%_0.03_255/0.8))]" />
            <div className="absolute bottom-4 left-4 text-white">
              <p className="text-[11px] font-semibold tracking-wide text-white/75 uppercase">{user?.name?.split(" ")[0] ?? "You"} wants to go to</p>
              <p className="font-display text-[24px] font-bold">{destination || "…"}</p>
              <p className="text-[13px] text-white/90">
                {startDate && endDate
                  ? `${new Date(startDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – ${new Date(endDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}${flex ? ` (±${flex}d)` : ""}`
                  : "Pick dates"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 p-4">
            {styles.length === 0 && <span className="text-[12.5px] text-text-muted">Your travel styles appear here</span>}
            {styles.map((s) => {
              const m = TRAVEL_STYLES.find((x) => x.value === s);
              return (
                <span key={s} className="rounded-full bg-surface-tint px-2.5 py-1 text-[12px] font-semibold text-text-secondary">
                  {m?.emoji} {m?.label}
                </span>
              );
            })}
          </div>
        </div>
        <ul className="mt-5 space-y-2 text-[13px] text-text-tertiary">
          <li>🔔 We notify you when someone posts overlapping dates.</li>
          <li>💬 Interested travellers can message you on GoTogether.</li>
          <li>🧳 Found your people? Turn it into a trip in one tap.</li>
        </ul>
      </aside>
    </div>
  );
}
