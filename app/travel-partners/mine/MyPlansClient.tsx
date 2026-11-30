"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import { useAuth } from "@/lib/auth-context";
import { deletePlan, getMyPlans, setPlanStatus, type MyPlan } from "@/lib/real-travel-plans";
import { getOrCreateDirectUserChat } from "@/lib/real-chat";
import { getDestinations, type AdminDestinationRow } from "@/lib/admin/data";
import { formatPlanBudget, formatPlanDates, styleMeta } from "@/lib/travel-plans";
import { bestCoverImage, placeholderForDestination } from "@/lib/stock-photos";

export function MyPlansClient() {
  const { user, isLoggedIn, loading, requireAuth } = useAuth();
  const router = useRouter();
  const sp = useSearchParams();
  const [plans, setPlans] = useState<MyPlan[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [destinations, setDestinations] = useState<AdminDestinationRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const posted = sp.get("posted") === "1";

  const load = useCallback(async () => {
    if (!user) return;
    const res = await getMyPlans(user.id);
    setPlans(res.plans);
    setUnavailable(res.unavailable);
  }, [user]);

  useEffect(() => {
    if (loading) return;
    if (!isLoggedIn) {
      requireAuth("see your travel plans", () => undefined);
      return;
    }
    Promise.resolve().then(load);
    getDestinations()
      .then(setDestinations)
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, isLoggedIn, load]);

  async function act(planId: string, fn: () => Promise<string | null>) {
    setBusy(planId);
    setError(null);
    const err = await fn();
    setBusy(null);
    if (err) setError(err);
    else load();
  }

  async function message(userId: string) {
    try {
      const roomId = await getOrCreateDirectUserChat(userId);
      router.push(`/messages?room=${roomId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open chat.");
    }
  }

  const slugFor = (p: MyPlan) =>
    destinations.find((d) => d.id === p.destination_id || d.name.toLowerCase() === p.destination_name.toLowerCase())?.slug ?? "";

  if (!isLoggedIn) {
    return (
      <div className="mx-auto max-w-[640px] px-5 py-20 text-center">
        <h1 className="font-display text-[26px] font-bold">Sign in to see your travel plans</h1>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[960px] px-5 py-10 sm:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/travel-partners" className="text-[13px] font-semibold text-text-tertiary hover:text-primary">
            &larr; Travel partners
          </Link>
          <h1 className="mt-1 font-display text-[30px] font-bold tracking-tight">My travel plans</h1>
        </div>
        <Link href="/travel-partners/new" className="rounded-full bg-accent px-5 py-2.5 text-[14px] font-bold text-white">
          + New plan
        </Link>
      </div>

      {posted && (
        <div className="hero-fade-in mb-6 rounded-2xl bg-trust-bg px-5 py-4 text-[14px] text-trust-fg">
          <strong>Your plan is live!</strong> We&apos;ll notify you when someone with overlapping dates posts or says
          they&apos;re interested. Meanwhile,{" "}
          <Link href="/travel-partners" className="font-bold underline">
            browse travellers
          </Link>
          .
        </div>
      )}
      {error && <p className="mb-4 rounded-xl bg-[oklch(97%_0.02_25)] px-4 py-3 text-[13px] font-semibold text-danger">{error}</p>}

      {unavailable ? (
        <p className="rounded-2xl bg-surface p-8 text-center text-[14px] text-text-tertiary ring-1 ring-border">
          Travel partners is launching soon.
        </p>
      ) : plans === null ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="h-[180px] rounded-[22px] skeleton" />
          ))}
        </div>
      ) : plans.length === 0 ? (
        <div className="rounded-[28px] bg-surface px-6 py-14 text-center ring-1 ring-border">
          <p className="text-[40px]">🗺️</p>
          <h2 className="mt-2 font-display text-[20px] font-bold">No plans yet</h2>
          <p className="mx-auto mt-2 max-w-[400px] text-[14px] text-text-tertiary">
            Post where you want to go and travellers with matching dates will find you.
          </p>
          <Link href="/travel-partners/new" className="mt-5 inline-block rounded-full bg-primary px-6 py-3 text-[14px] font-bold text-white">
            Post my first plan
          </Link>
        </div>
      ) : (
        <ul className="space-y-5">
          {plans.map((p) => {
            const expired = p.end_date < new Date().toISOString().slice(0, 10);
            const budget = formatPlanBudget(p.budget_min, p.budget_max);
            const slug = slugFor(p);
            return (
              <li key={p.id} className="overflow-hidden rounded-[22px] bg-surface ring-1 ring-border">
                <div className="grid sm:grid-cols-[220px_1fr]">
                  <div className="relative h-[140px] sm:h-auto">
                    <SmartImage
                      src={bestCoverImage({ destinationName: p.destination_name })}
                      alt=""
                      fill
                      sizes="220px"
                      fallbackSrc={placeholderForDestination(p.destination_name)}
                      className="object-cover"
                    />
                    <span
                      className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        expired ? "bg-surface-hover text-text-muted" : p.status === "open" ? "bg-[oklch(75%_0.16_145)] text-[oklch(25%_0.08_145)]" : "bg-white/90 text-text-secondary"
                      }`}
                    >
                      {expired ? "Dates passed" : p.status === "open" ? "● Open" : "Closed"}
                    </span>
                  </div>
                  <div className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-[20px] font-bold">{p.destination_name}</h2>
                        <p className="text-[13px] text-text-tertiary">
                          🗓️ {formatPlanDates(p.start_date, p.end_date, p.flexible_days)}
                          {budget ? ` · 💰 ${budget}` : ""}
                          {p.women_only ? " · Women only" : ""}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {p.travel_styles.map((s) => (
                            <span key={s} className="rounded-full bg-surface-tint px-2.5 py-0.5 text-[11.5px] font-semibold text-text-secondary">
                              {styleMeta(s)?.emoji} {styleMeta(s)?.label ?? s}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {p.matchCount > 0 && p.status === "open" && (
                          <Link
                            href={`/travel-partners?destination=${encodeURIComponent(p.destination_name)}&month=${p.start_date.slice(0, 7)}`}
                            className="rounded-full bg-[oklch(95%_0.05_145)] px-3.5 py-2 text-[12.5px] font-bold text-trust-fg"
                          >
                            ✨ {p.matchCount} match{p.matchCount === 1 ? "" : "es"}
                          </Link>
                        )}
                        <Link
                          href={`/create-trip?fromPlan=1${slug ? `&destination=${slug}` : ""}&start=${p.start_date}&end=${p.end_date}`}
                          className="rounded-full bg-primary px-3.5 py-2 text-[12.5px] font-bold text-white"
                        >
                          🧳 Turn into a trip
                        </Link>
                        {!expired && (
                          <button
                            disabled={busy === p.id}
                            onClick={() => act(p.id, () => setPlanStatus(p.id, p.status === "open" ? "closed" : "open"))}
                            className="rounded-full bg-surface-tint px-3.5 py-2 text-[12.5px] font-bold text-text-secondary hover:bg-surface-hover"
                          >
                            {p.status === "open" ? "Close" : "Reopen"}
                          </button>
                        )}
                        <button
                          disabled={busy === p.id}
                          onClick={() => {
                            if (window.confirm("Delete this plan? This can't be undone.")) act(p.id, () => deletePlan(p.id));
                          }}
                          className="rounded-full px-3 py-2 text-[12.5px] font-bold text-danger hover:bg-[oklch(97%_0.02_25)]"
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-border-divider pt-4">
                      <p className="mb-2 text-[12px] font-bold tracking-wide text-text-muted uppercase">
                        Interested travellers ({p.interests.length})
                      </p>
                      {p.interests.length === 0 ? (
                        <p className="text-[13px] text-text-muted">No one yet — we&apos;ll notify you.</p>
                      ) : (
                        <ul className="space-y-2.5">
                          {p.interests.map((i) => (
                            <li key={i.userId} className="flex items-center gap-3">
                              <Link href={`/profile/${i.userId}`} className="relative h-9 w-9 flex-none overflow-hidden rounded-full bg-surface-avatar">
                                {i.avatarUrl ? (
                                  <SmartImage src={i.avatarUrl} alt="" fill sizes="36px" className="object-cover" />
                                ) : (
                                  <span className="flex h-full w-full items-center justify-center text-[13px] font-bold">{i.name.slice(0, 1)}</span>
                                )}
                              </Link>
                              <div className="min-w-0 flex-1">
                                <Link href={`/profile/${i.userId}`} className="text-[13.5px] font-bold hover:text-primary">
                                  {i.name}
                                </Link>
                                {i.message && <p className="truncate text-[12.5px] text-text-tertiary">&ldquo;{i.message}&rdquo;</p>}
                              </div>
                              <button
                                onClick={() => message(i.userId)}
                                className="flex-none rounded-full bg-tile-blue px-3.5 py-1.5 text-[12.5px] font-bold text-primary hover:bg-[oklch(90%_0.05_255)]"
                              >
                                💬 Message
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
