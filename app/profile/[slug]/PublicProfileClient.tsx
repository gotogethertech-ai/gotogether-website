"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FollowButton } from "@/components/clicks/FollowButton";
import { JourneyDashboard } from "@/components/journey/JourneyDashboard";
import { ReportModal } from "@/components/clicks/ReportModal";
import { getOrCreateDirectUserChat } from "@/lib/real-chat";
import { blockUser, isBlocked, unblockUser } from "@/lib/real-travel-plans";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/lib/auth-context";
import {
  ProfileHeader,
  TrustStrip,
  StatGrid,
  BadgeRow,
  TrustScoreBreakdown,
  ReviewsSection,
  TravelHistorySection,
} from "@/components/profile/ProfileSections";
import { ClicksSection } from "@/components/profile/ClicksSection";
import { FollowSummary } from "@/components/profile/FollowSummary";
import type { ProfileData } from "@/lib/profiles-data";

/**
 * Public Profile — Concept C (Balanced Profile with Progressive
 * Disclosure), approved: identity → trust summarized immediately →
 * progressively deeper evidence on scroll. Single generous column, no
 * sidebar. Reputation-evidence page with Follow / Message / Report /
 * Block actions for other travellers.
 */
export function PublicProfileClient({ profile }: { profile: ProfileData }) {
  const { user, requireAuth } = useAuth();
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const router = useRouter();

  const isSelf = !!user && (user.id === profile.slug || user.name === profile.name);

  useEffect(() => {
    if (!user || isSelf) return;
    let cancelled = false;
    isBlocked(user.id, profile.slug)
      .then((b) => {
        if (!cancelled) setBlocked(b);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user, isSelf, profile.slug]);

  function handleShare() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  function handleReport() {
    requireAuth("report this profile", () => {
      setMenuOpen(false);
      setReporting(true);
    });
  }

  function handleBlock() {
    requireAuth("block this traveller", async () => {
      if (!user) return;
      setMenuOpen(false);
      if (blocked) {
        const err = await unblockUser(user.id, profile.slug);
        if (err) return setNotice(err);
        setBlocked(false);
        return setNotice("Unblocked.");
      }
      if (!window.confirm(`Block ${profile.name.split(" ")[0]}? You won't see each other's travel plans or be able to message each other.`)) return;
      const err = await blockUser(user.id, profile.slug);
      if (err) return setNotice(err);
      setBlocked(true);
      setNotice("Blocked. You can unblock from this menu any time.");
    });
  }

  function handleMessage() {
    requireAuth("message this traveller", async () => {
      try {
        const roomId = await getOrCreateDirectUserChat(profile.slug);
        router.push(`/messages?room=${roomId}`);
      } catch (e) {
        setNotice(e instanceof Error ? e.message.replace(/^ERROR:\s*/, "") : "Couldn't open chat.");
      }
    });
  }

  if (profile.suspended) {
    return (
      <>
        <Header activePath="/explore" />
        <main className="flex-1 bg-surface">
          <div className="mx-auto max-w-[860px] px-8 py-24 text-center">
            <p className="text-[13.5px] text-text-tertiary">This profile is currently unavailable</p>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header activePath="/explore" />
      <main className="flex-1 bg-surface">
        <div className="mx-auto max-w-[860px] px-8 py-8 pb-20 max-[599px]:px-4">
          {isSelf ? (
            <div className="mb-5 flex items-center justify-between rounded-2xl bg-[oklch(94%_0.05_255)] px-5 py-3.5">
              <span className="text-[12.5px] font-semibold text-primary">This is your public profile</span>
              <Link href="/profile/edit" className="text-[12px] font-bold text-primary hover:underline">
                Edit Profile →
              </Link>
            </div>
          ) : (
            <div className="relative mb-5 flex justify-end gap-2">
              {!blocked && <FollowButton targetUserId={profile.slug} />}
              {!blocked && (
                <button
                  onClick={handleMessage}
                  className="rounded-full bg-primary px-4 py-1.5 text-[12.5px] font-semibold text-white hover:bg-primary-hover"
                >
                  💬 Message
                </button>
              )}
              <button
                onClick={handleShare}
                aria-label="Share profile"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border-input text-text-tertiary hover:bg-surface-hover"
              >
                ⇪
              </button>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="More actions"
                aria-expanded={menuOpen}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border-input text-text-tertiary hover:bg-surface-hover"
              >
                ⋮
              </button>
              {menuOpen && (
                <div className="absolute top-11 right-0 z-20 w-[200px] rounded-2xl border border-border bg-surface p-1.5 shadow-[0_16px_40px_-12px_oklch(20%_0.02_255/0.3)]">
                  <button onClick={handleReport} className="block w-full rounded-xl px-3 py-2 text-left text-[13px] hover:bg-surface-hover">
                    🚩 Report profile
                  </button>
                  <button onClick={handleBlock} className="block w-full rounded-xl px-3 py-2 text-left text-[13px] text-danger hover:bg-surface-hover">
                    {blocked ? "Unblock" : "⛔ Block"}
                  </button>
                </div>
              )}
              {notice && (
                <span role="status" className="self-center text-[11.5px] font-semibold text-text-secondary">
                  {notice}
                </span>
              )}
              {copied && (
                <span role="status" className="self-center text-[11.5px] font-semibold text-trust-fg">
                  Link copied
                </span>
              )}
            </div>
          )}

          {reporting && <ReportModal contentType="user" contentId={profile.slug} onClose={() => setReporting(false)} />}
          <div className="flex flex-col gap-8">
            <ProfileHeader profile={profile} />
            <TrustStrip profile={profile} />
            <div>
              <h2 className="mb-3 font-display text-base font-bold">Travel activity</h2>
              <StatGrid profile={profile} />
            </div>
            <BadgeRow profile={profile} />
            <TrustScoreBreakdown profile={profile} />
            <div>
              <h2 className="mb-3 font-display text-base font-bold">Travel journey</h2>
              <JourneyDashboard
                userId={profile.slug}
                firstName={profile.name.split(" ")[0] ?? ""}
                initialPlaces={profile.journey ?? []}
                editable={false}
              />
            </div>
            <FollowSummary userId={profile.slug} isSelf={isSelf} />
            <ClicksSection userId={profile.slug} includeDrafts={false} />
            <ReviewsSection profile={profile} />
            <TravelHistorySection profile={profile} />

            {profile.activeTripId && (
              <div className="rounded-2xl border border-border p-4">
                <Link
                  href={`/trips/${profile.activeTripId}`}
                  className="text-[12.5px] font-semibold text-primary hover:underline"
                >
                  View {profile.name.split(" ")[0]}&apos;s active trip →
                </Link>
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
