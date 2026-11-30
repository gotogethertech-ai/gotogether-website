"use client";

import Link from "next/link";
import { useState } from "react";
import { ScrollRow } from "@/components/ui/ScrollRow";
import { Avatar } from "@/components/Avatar";
import type { ProfileData, Review, TravelHistoryEntry } from "@/lib/profiles-data";
import { TRUST_DISCLAIMER } from "@/lib/trust";

/** Header — photo/initials, name, city + member since, bio (clamped with
 * expand), verification badges. Shared between Public Profile and My
 * Profile; `actions` slot lets each page supply its own top-right controls
 * (Report/Share for visitors, Edit Profile for the owner). */
export function ProfileHeader({
  profile,
  actions,
}: {
  profile: ProfileData;
  actions?: React.ReactNode;
}) {
  const [bioExpanded, setBioExpanded] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const bioNeedsClamp = profile.bio.length > 140;
  const hasPhoto = !!profile.avatarUrl;

  return (
    <div className="flex flex-col gap-4 min-[600px]:flex-row min-[600px]:items-start">
      <Avatar
        avatarUrl={profile.avatarUrl}
        initials={profile.initials}
        size={96}
        alt={hasPhoto ? `${profile.name}'s photo` : ""}
        className="text-xl"
        onClick={hasPhoto ? () => setPhotoOpen(true) : undefined}
      />
      {photoOpen && hasPhoto && (
        <div
          role="dialog"
          aria-label={`${profile.name}'s photo`}
          onClick={() => setPhotoOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={profile.avatarUrl ?? undefined}
            alt={`${profile.name}'s photo`}
            className="max-h-[85vh] max-w-[85vw] rounded-2xl object-contain"
          />
          <button
            aria-label="Close"
            onClick={() => setPhotoOpen(false)}
            className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-lg font-bold text-text-primary hover:bg-white"
          >
            ×
          </button>
        </div>
      )}
      <div className="flex-1">
        <div className="mb-1 flex flex-wrap items-start justify-between gap-2">
          <h1 className="font-display text-2xl font-bold">{profile.name}</h1>
          {actions}
        </div>
        <div className="mb-2 text-[12px] text-text-muted">
          {profile.city} · Member since {profile.memberSince}
        </div>
        <p className={`mb-2 max-w-[520px] text-[12.5px] leading-relaxed text-text-secondary ${!bioExpanded && bioNeedsClamp ? "line-clamp-3" : ""}`}>
          {profile.bio}
        </p>
        {bioNeedsClamp && (
          <button
            onClick={() => setBioExpanded((v) => !v)}
            className="mb-2 text-[11.5px] font-semibold text-primary hover:underline"
          >
            {bioExpanded ? "Show less" : "Read more"}
          </button>
        )}
        {profile.verifications.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {profile.verifications.map((v) => (
              <span
                key={v.label}
                title={v.description}
                tabIndex={0}
                className="inline-flex items-center gap-1 rounded-md bg-[oklch(93%_0.03_185)] px-2 py-0.5 text-[10px] font-bold text-[oklch(35%_0.08_185)]"
              >
                ✓ {v.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Always-visible glance summary — score (or "New traveller") + basis,
 * trips completed, as organiser, plus the not-a-guarantee note. */
export function TrustStrip({ profile }: { profile: ProfileData }) {
  const isNew = profile.trustScore === null;
  return (
    <div className="rounded-2xl bg-surface-tint px-5 py-4">
      <div className="flex flex-wrap items-center gap-5">
        <div>
          {isNew ? (
            <div className="text-lg font-bold text-text-secondary">🌱 New traveller</div>
          ) : (
            <div className="text-lg font-bold text-trust-fg">⭐ {profile.trustScore!.toFixed(1)}</div>
          )}
          <div className="text-[10.5px] text-text-muted">
            {isNew
              ? "No reviews yet — a Trust Score appears after their first reviewed trip"
              : `Trust Score · from ${profile.reviewCount} review${profile.reviewCount === 1 ? "" : "s"}`}
          </div>
        </div>
        <div className="h-8 w-px bg-border-divider" aria-hidden="true" />
        <div className="text-[12.5px] font-semibold text-text-secondary">
          {profile.tripsCompleted} trip{profile.tripsCompleted === 1 ? "" : "s"} completed
        </div>
        <div className="h-8 w-px bg-border-divider" aria-hidden="true" />
        <div className="text-[12.5px] font-semibold text-text-secondary">{profile.stats.tripsOrganized} as organiser</div>
        {profile.idVerified && (
          <>
            <div className="h-8 w-px bg-border-divider" aria-hidden="true" />
            <div className="text-[12.5px] font-semibold text-trust-fg">✓ ID verified</div>
          </>
        )}
      </div>
      <p className="mt-2.5 text-[10.5px] leading-relaxed text-text-muted">
        {TRUST_DISCLAIMER}{" "}
        <Link href="/trust-safety#trust-score" className="font-semibold text-primary hover:underline">
          How it works
        </Link>
      </p>
    </div>
  );
}

/** The 7 documented stat fields, no more — never a fabricated category.
 * Response Rate / Avg. Reply Time conditionally hide when the person has
 * never organized a trip, per the Personal Area blueprint's self-critique. */
export function StatGrid({ profile, compact = false }: { profile: ProfileData; compact?: boolean }) {
  const { stats } = profile;
  const hasOrganized = stats.tripsOrganized > 0;
  const items: { value: string | number; label: string }[] = [
    { value: stats.tripsJoined, label: "Trips Joined" },
    { value: stats.tripsCompleted, label: "Trips Completed" },
    { value: stats.tripsOrganized, label: "Trips Organized" },
    { value: stats.citiesExplored, label: "Cities Explored" },
  ];
  if (!compact) {
    if (hasOrganized && stats.responseRate !== null) {
      items.push({ value: `${stats.responseRate}%`, label: "Join-Request Response Rate" });
    }
    if (hasOrganized && stats.avgReplyTime) {
      items.push({ value: stats.avgReplyTime, label: "Avg. Reply Time" });
    }
    items.push({ value: stats.memberSince, label: "Member Since" });
  }
  return (
    <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="rounded-xl bg-[oklch(98%_0.004_255)] px-3.5 py-3.5 text-center">
          <div className="text-lg font-bold">{item.value}</div>
          <div className="text-[10.5px] text-text-muted">{item.label}</div>
        </div>
      ))}
    </div>
  );
}

/** Up to 4 badges + expand — omitted entirely (not empty) when there are
 * none, per the "no locked/greyed badges" rule. */
export function BadgeRow({ profile }: { profile: ProfileData }) {
  const [expanded, setExpanded] = useState(false);
  if (profile.badges.length === 0) return null;
  const visible = expanded ? profile.badges : profile.badges.slice(0, 4);
  const hidden = profile.badges.length - visible.length;

  return (
    <div>
      <h2 className="mb-3 font-display text-base font-bold">Badges</h2>
      <ScrollRow ariaLabel="Badges">
        {visible.map((b) => (
          <div
            key={b.key}
            title={b.description}
            tabIndex={0}
            className="flex w-21 flex-none flex-col items-center gap-1.5 rounded-2xl bg-surface-tint p-2.5 text-center"
            style={{ width: 84 }}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-avatar text-2xl" style={{ width: 56, height: 56 }}>
              {b.icon}
            </div>
            <span className="text-[10px] font-semibold leading-tight">{b.label}</span>
          </div>
        ))}
        {hidden > 0 && (
          <button
            onClick={() => setExpanded(true)}
            className="flex w-21 flex-none flex-col items-center justify-center gap-1 rounded-2xl bg-surface-tint text-[11px] font-semibold text-primary"
            style={{ width: 84, height: 56 + 12 + 16 }}
          >
            +{hidden} more
          </button>
        )}
      </ScrollRow>
    </div>
  );
}

/** Trust Score breakdown — the actual facts the score is built from
 * (reviews, trips completed, organiser cancellations), never invented
 * sub-scores. Plus the verification badges and the not-a-guarantee note. */
export function TrustScoreBreakdown({ profile }: { profile: ProfileData }) {
  const f = profile.trustFacts;
  const rows: { icon: string; label: string; value: string; tone?: "neg" }[] = [
    {
      icon: "⭐",
      label: "Average rating from co-travellers",
      value: f?.avgRating ? `${f.avgRating.toFixed(1)} / 5 · ${f.reviewCount} review${f.reviewCount === 1 ? "" : "s"}` : "No reviews yet",
    },
    { icon: "🧭", label: "Trips organised to completion", value: String(f?.tripsOrganizedCompleted ?? profile.stats.tripsOrganized) },
    { icon: "🎒", label: "Trips joined to completion", value: String(f?.tripsJoinedCompleted ?? profile.stats.tripsJoined) },
    { icon: "✕", label: "Trips cancelled as organiser", value: String(f?.organizerCancellations ?? 0), tone: "neg" },
  ];
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-base font-bold">Trust Score breakdown</h2>
        <span className={`text-[13px] font-bold ${profile.trustScore === null ? "text-text-tertiary" : "text-trust-fg"}`}>
          {profile.trustScore === null ? "🌱 New traveller" : `⭐ ${profile.trustScore.toFixed(1)} / 10`}
        </span>
      </div>
      <ul className="divide-y divide-border-divider overflow-hidden rounded-2xl ring-1 ring-border-divider">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="flex items-center gap-2.5 text-[12.5px] text-text-secondary">
              <span aria-hidden className="w-5 text-center">{r.icon}</span>
              {r.label}
            </span>
            <span className={`text-[12.5px] font-bold ${r.tone === "neg" && r.value !== "0" ? "text-danger" : "text-text-primary"}`}>{r.value}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        {profile.verifications.map((v) => (
          <span key={v.label} title={v.description} className="rounded-full bg-trust-bg px-2.5 py-1 text-[11px] font-semibold text-trust-fg">
            ✓ {v.label}
          </span>
        ))}
        {!profile.idVerified && (
          <span className="rounded-full bg-surface-tint px-2.5 py-1 text-[11px] font-semibold text-text-muted">ID not verified yet</span>
        )}
        {profile.memberSince && (
          <span className="rounded-full bg-surface-tint px-2.5 py-1 text-[11px] font-semibold text-text-secondary">
            Member since {profile.memberSince}
          </span>
        )}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-text-muted">
        The score weighs co-traveller review ratings most, adds credit for trips organised to completion, and deducts for
        trips cancelled as organiser. {TRUST_DISCLAIMER}{" "}
        <Link href="/trust-safety#trust-score" className="font-semibold text-primary hover:underline">
          Learn more
        </Link>
      </p>
    </div>
  );
}

const PAGE_SIZE = 5;

/** Reviews — 5 most recent, batch "Show more", full unfiltered text, calm
 * empty state. */
export function ReviewsSection({ profile }: { profile: ProfileData }) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const visible = profile.reviews.slice(0, visibleCount);
  const hasMore = visibleCount < profile.reviews.length;

  return (
    <div>
      <h2 className="mb-3 font-display text-base font-bold">Reviews ({profile.reviewCount})</h2>
      {profile.reviews.length === 0 ? (
        <p className="text-[12.5px] text-text-tertiary">
          No reviews yet — {profile.name.split(" ")[0]} hasn&apos;t completed a trip on GoTogether yet.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-4">
            {visible.map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </div>
          {hasMore && <ShowMoreButton onClick={() => setVisibleCount((c) => c + PAGE_SIZE)} />}
        </>
      )}
    </div>
  );
}

export function ReviewCard({ review }: { review: Review }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2.5">
        <div
          className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-surface-avatar text-[10px] font-semibold text-[oklch(40%_0.1_255)]"
          style={{ width: 28, height: 28 }}
        >
          {review.reviewerInitials}
        </div>
        <div className="text-[12px]">
          <span className="font-semibold">{review.reviewerName}</span>
          <span className="text-text-muted"> · {review.tripName} · {review.date}</span>
          <div className="mt-0.5 text-[11px] font-semibold text-[oklch(70%_0.15_80)]">
            {"⭐".repeat(Math.max(0, Math.min(5, Math.round(review.rating))))} {review.rating.toFixed(1)}
          </div>
        </div>
      </div>
      <p className="mb-2 text-[12.5px] leading-relaxed text-text-secondary">{review.text}</p>
      {review.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {review.tags.map((tag) => (
            <span key={tag} className="rounded-md bg-surface-tint px-2 py-0.5 text-[10px] font-semibold text-text-tertiary">
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Travel history — most-recent-first card list, cancelled trips included
 * transparently (never filtered out — that would look like concealment). */
export function TravelHistorySection({ profile }: { profile: ProfileData }) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const visible = profile.history.slice(0, visibleCount);
  const hasMore = visibleCount < profile.history.length;

  return (
    <div>
      <h2 className="mb-3 font-display text-base font-bold">Travel history</h2>
      {profile.history.length === 0 ? (
        <p className="text-[12.5px] text-text-tertiary">No completed trips yet.</p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            {visible.map((h) => (
              <TravelHistoryCard key={h.id} entry={h} />
            ))}
          </div>
          {hasMore && <ShowMoreButton onClick={() => setVisibleCount((c) => c + PAGE_SIZE)} />}
        </>
      )}
    </div>
  );
}

function TravelHistoryCard({ entry }: { entry: TravelHistoryEntry }) {
  const isCancelled = entry.status === "Cancelled";
  return (
    <div className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
      <div>
        <div className="text-[13px] font-bold">{entry.destination}</div>
        <div className="text-[11px] text-text-muted">
          {entry.dates} · {entry.role}
        </div>
      </div>
      <span
        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
          isCancelled ? "bg-[oklch(96%_0.03_25)] text-[oklch(45%_0.15_25)]" : "bg-surface-tint text-text-tertiary"
        }`}
      >
        {entry.status}
      </span>
    </div>
  );
}

/** Shared "Show more" — batch-loaded, not infinite scroll, reused across
 * both Reviews and Travel History per explicit self-critique callout. */
export function ShowMoreButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="mt-3 text-[12px] font-semibold text-primary hover:underline">
      Show more →
    </button>
  );
}
