"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import { PlanCard } from "@/components/partners/PlanCard";
import { PlanActions } from "@/components/partners/PlanActions";
import { useAuth } from "@/lib/auth-context";
import { browsePlans, type PlanFilters } from "@/lib/real-travel-plans";
import { TRAVEL_STYLES, type BrowsePlanRow } from "@/lib/travel-plans";
import { getDestinations, type AdminDestinationRow } from "@/lib/admin/data";
import { PHOTOS } from "@/lib/stock-photos";

const PAGE = 24;

const AGE_BANDS = [
  { label: "Any age", min: null, max: null },
  { label: "18–24", min: 18, max: 24 },
  { label: "25–30", min: 25, max: 30 },
  { label: "31–40", min: 31, max: 40 },
  { label: "40+", min: 40, max: null },
] as const;

function monthRange(month: string): { from: string; to: string } | null {
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  const [y, m] = month.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

export function TravelPartnersClient() {
  const { user } = useAuth();
  const router = useRouter();
  const sp = useSearchParams();

  const [destination, setDestination] = useState(sp.get("destination") ?? "");
  const [month, setMonth] = useState(sp.get("month") ?? "");
  const [styles, setStyles] = useState<string[]>(() => (sp.get("styles") ?? "").split(",").filter(Boolean));
  const [ageBand, setAgeBand] = useState(() => Math.max(0, AGE_BANDS.findIndex((b) => b.label === sp.get("age"))));
  const [gender, setGender] = useState(sp.get("gender") ?? "");
  const [verifiedOnly, setVerifiedOnly] = useState(sp.get("verified") === "1");
  const [womenOnly, setWomenOnly] = useState(sp.get("womenOnly") === "1");

  const [plans, setPlans] = useState<BrowsePlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [destinations, setDestinations] = useState<AdminDestinationRow[]>([]);

  const months = useMemo(() => {
    const out: { value: string; label: string }[] = [];
    const d = new Date();
    d.setDate(1);
    for (let i = 0; i < 12; i++) {
      out.push({
        value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        label: d.toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
      });
      d.setMonth(d.getMonth() + 1);
    }
    return out;
  }, []);

  const filters: PlanFilters = useMemo(() => {
    const range = monthRange(month);
    const band = AGE_BANDS[ageBand];
    return {
      destination,
      from: range?.from,
      to: range?.to,
      styles,
      minAge: band.min,
      maxAge: band.max,
      gender,
      verifiedOnly,
      womenOnly,
    };
  }, [destination, month, styles, ageBand, gender, verifiedOnly, womenOnly]);

  useEffect(() => {
    getDestinations()
      .then(setDestinations)
      .catch(() => undefined);
  }, []);

  // Keep the URL shareable.
  useEffect(() => {
    const p = new URLSearchParams();
    if (destination) p.set("destination", destination);
    if (month) p.set("month", month);
    if (styles.length) p.set("styles", styles.join(","));
    if (ageBand) p.set("age", AGE_BANDS[ageBand].label);
    if (gender) p.set("gender", gender);
    if (verifiedOnly) p.set("verified", "1");
    if (womenOnly) p.set("womenOnly", "1");
    const qs = p.toString();
    router.replace(qs ? `/travel-partners?${qs}` : "/travel-partners", { scroll: false });
  }, [destination, month, styles, ageBand, gender, verifiedOnly, womenOnly, router]);

  const load = useCallback(
    async (offset: number) => {
      setLoading(true);
      const res = await browsePlans(filters, offset, PAGE);
      setUnavailable(res.unavailable);
      setError(res.error);
      setPlans((prev) => (offset === 0 ? res.plans : [...prev, ...res.plans]));
      setHasMore(res.plans.length === PAGE);
      setLoading(false);
    },
    [filters]
  );

  useEffect(() => {
    const t = window.setTimeout(() => load(0), destination ? 250 : 0);
    return () => window.clearTimeout(t);
  }, [load, destination]);

  const toggleStyle = (v: string) => setStyles((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]));
  const activeCount =
    (destination ? 1 : 0) + (month ? 1 : 0) + styles.length + (ageBand ? 1 : 0) + (gender ? 1 : 0) + (verifiedOnly ? 1 : 0) + (womenOnly ? 1 : 0);
  const clearAll = () => {
    setDestination("");
    setMonth("");
    setStyles([]);
    setAgeBand(0);
    setGender("");
    setVerifiedOnly(false);
    setWomenOnly(false);
  };

  return (
    <>
      {/* Banner */}
      <section className="relative isolate overflow-hidden text-white">
        <SmartImage src={PHOTOS.trekkersSnow.src} alt="" fill sizes="100vw" preload className="-z-10 object-cover" fallbackSrc="/placeholders/scenic.svg" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,oklch(15%_0.04_255/0.88),oklch(15%_0.04_255/0.45))]" />
        <div className="mx-auto max-w-(--section-max-width) px-5 py-14 sm:px-8 sm:py-16">
          <p className="mb-2 text-[12px] font-bold tracking-[0.14em] text-[oklch(85%_0.12_70)] uppercase">Find travel partners</p>
          <h1 className="max-w-[640px] font-display text-[34px] leading-[1.08] font-bold tracking-tight sm:text-[46px]">
            Travellers heading your way
          </h1>
          <p className="mt-3 max-w-[560px] text-[15.5px] leading-relaxed text-white/85">
            See who wants to go where you&apos;re going, around the same dates. Say you&apos;re interested, message them, or
            post your own plan and let them find you.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/travel-partners/new" className="rounded-full bg-accent px-6 py-3 text-[14.5px] font-bold text-white transition-transform hover:scale-[1.03]">
              + Post where you want to go
            </Link>
            {user && (
              <Link href="/travel-partners/mine" className="rounded-full bg-white/15 px-6 py-3 text-[14.5px] font-bold text-white ring-1 ring-white/40 backdrop-blur-md hover:bg-white/25">
                My plans
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="sticky top-[var(--header-height-mobile)] z-20 border-b border-border bg-surface/95 backdrop-blur md:top-[var(--header-height-desktop)]">
        <div className="mx-auto max-w-(--section-max-width) px-5 py-3 sm:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <input
              list="tp-destinations"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="📍 Destination"
              aria-label="Destination"
              className="h-10 w-[180px] rounded-full border border-border-input bg-surface px-4 text-[13px] outline-none focus:border-primary"
            />
            <datalist id="tp-destinations">
              {destinations.map((d) => (
                <option key={d.id} value={d.name} />
              ))}
            </datalist>
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-label="Month"
              className="h-10 rounded-full border border-border-input bg-surface px-3 text-[13px] outline-none focus:border-primary"
            >
              <option value="">🗓️ Any month</option>
              {months.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <select
              value={ageBand}
              onChange={(e) => setAgeBand(Number(e.target.value))}
              aria-label="Age"
              className="h-10 rounded-full border border-border-input bg-surface px-3 text-[13px] outline-none focus:border-primary"
            >
              {AGE_BANDS.map((b, i) => (
                <option key={b.label} value={i}>
                  {i === 0 ? "🎂 Any age" : `Age ${b.label}`}
                </option>
              ))}
            </select>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              aria-label="Gender"
              className="h-10 rounded-full border border-border-input bg-surface px-3 text-[13px] outline-none focus:border-primary"
            >
              <option value="">👥 Anyone</option>
              <option value="female">Women</option>
              <option value="male">Men</option>
            </select>
            <button
              onClick={() => setVerifiedOnly((v) => !v)}
              aria-pressed={verifiedOnly}
              className={`h-10 rounded-full px-4 text-[13px] font-semibold ring-1 transition-colors ${
                verifiedOnly ? "bg-trust-bg text-trust-fg ring-trust-fg/30" : "bg-surface text-text-secondary ring-border-input hover:ring-primary/40"
              }`}
            >
              ✓ ID verified
            </button>
            <button
              onClick={() => setWomenOnly((v) => !v)}
              aria-pressed={womenOnly}
              className={`h-10 rounded-full px-4 text-[13px] font-semibold ring-1 transition-colors ${
                womenOnly ? "bg-[oklch(95%_0.04_350)] text-[oklch(45%_0.15_350)] ring-[oklch(70%_0.15_350/0.4)]" : "bg-surface text-text-secondary ring-border-input hover:ring-primary/40"
              }`}
            >
              Women-only plans
            </button>
            {activeCount > 0 && (
              <button onClick={clearAll} className="h-10 px-2 text-[13px] font-semibold text-primary hover:underline">
                Clear all ({activeCount})
              </button>
            )}
          </div>
          <div className="no-scrollbar mt-2.5 -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
            {TRAVEL_STYLES.map((s) => {
              const on = styles.includes(s.value);
              return (
                <button
                  key={s.value}
                  onClick={() => toggleStyle(s.value)}
                  aria-pressed={on}
                  className={`flex-none rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                    on ? "bg-primary text-white" : "bg-surface-tint text-text-secondary hover:bg-surface-hover"
                  }`}
                >
                  {s.emoji} {s.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Results */}
      <section className="mx-auto max-w-(--section-max-width) px-5 py-8 sm:px-8">
        {unavailable ? (
          <div className="rounded-[28px] bg-surface px-6 py-16 text-center ring-1 ring-border">
            <p className="mb-2 text-[40px]">🧭</p>
            <h2 className="font-display text-[22px] font-bold">Travel partners is almost here</h2>
            <p className="mx-auto mt-2 max-w-[440px] text-[14px] text-text-tertiary">
              We&apos;re switching this feature on. In the meantime, browse trips that are already open to join.
            </p>
            <Link href="/explore" className="mt-5 inline-block rounded-full bg-primary px-6 py-3 text-[14px] font-bold text-white">
              Explore trips
            </Link>
          </div>
        ) : error ? (
          <p className="rounded-2xl bg-surface p-6 text-center text-[14px] text-danger ring-1 ring-border">
            Couldn&apos;t load travellers right now. Please refresh to try again.
          </p>
        ) : loading && plans.length === 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-[340px] rounded-[22px] skeleton" />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <div className="rounded-[28px] bg-surface px-6 py-16 text-center ring-1 ring-border">
            <p className="mb-2 text-[40px]">🏕️</p>
            <h2 className="font-display text-[22px] font-bold">
              {activeCount ? "No travellers match these filters yet" : "Be the first to post a plan"}
            </h2>
            <p className="mx-auto mt-2 max-w-[440px] text-[14px] text-text-tertiary">
              Post where you want to go — we&apos;ll notify you the moment someone with overlapping dates posts too.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/travel-partners/new" className="rounded-full bg-accent px-6 py-3 text-[14px] font-bold text-white">
                + Post my plan
              </Link>
              {activeCount > 0 && (
                <button onClick={clearAll} className="rounded-full bg-surface-tint px-6 py-3 text-[14px] font-bold text-text-secondary">
                  Clear filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <p className="mb-4 text-[13px] font-semibold text-text-muted">
              {plans.length}
              {hasMore ? "+" : ""} traveller{plans.length === 1 ? "" : "s"} looking for partners
            </p>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {plans.map((p) => (
                <PlanCard
                  key={p.id}
                  plan={p}
                  actions={
                    <PlanActions
                      plan={p}
                      onChange={(patch) => setPlans((all) => all.map((x) => (x.id === p.id ? { ...x, ...patch } : x)))}
                      onBlocked={(uid) => setPlans((all) => all.filter((x) => x.user_id !== uid))}
                    />
                  }
                />
              ))}
            </div>
            {hasMore && (
              <div className="mt-8 text-center">
                <button
                  onClick={() => load(plans.length)}
                  disabled={loading}
                  className="rounded-full bg-surface px-6 py-3 text-[14px] font-bold text-text-primary ring-1 ring-border hover:ring-primary/40"
                >
                  {loading ? "Loading…" : "Show more travellers"}
                </button>
              </div>
            )}
          </>
        )}

        <p className="mx-auto mt-10 max-w-[620px] text-center text-[12px] leading-relaxed text-text-muted">
          Plans show a traveller&apos;s first name, age and gender. Always chat on GoTogether first, meet in public places,
          and share your plans with someone you trust. <Link href="/trust-safety" className="font-semibold text-primary hover:underline">Safety tips</Link>
        </p>
      </section>
    </>
  );
}
