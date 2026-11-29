"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { FollowButton } from "@/components/clicks/FollowButton";
import { ReportModal } from "@/components/clicks/ReportModal";
import { getOrCreateDirectUserChat } from "@/lib/real-chat";
import { blockUser, expressInterest, withdrawInterest } from "@/lib/real-travel-plans";
import type { BrowsePlanRow } from "@/lib/travel-plans";

/**
 * Viewer actions on someone's travel plan: I'm interested (with optional
 * note), Message, Follow, and a ⋯ menu with Report / Block.
 */
export function PlanActions({
  plan,
  onChange,
  onBlocked,
}: {
  plan: BrowsePlanRow;
  onChange?: (patch: Partial<BrowsePlanRow>) => void;
  onBlocked?: (userId: string) => void;
}) {
  const { user, requireAuth, requireCompleteProfile } = useAuth();
  const router = useRouter();
  const [composer, setComposer] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);

  if (user?.id === plan.user_id) {
    return (
      <Link
        href="/travel-partners/mine"
        className="block w-full rounded-full bg-surface-tint py-2.5 text-center text-[13px] font-bold text-text-secondary hover:bg-surface-hover"
      >
        Your plan · Manage
      </Link>
    );
  }

  const womenOnlyBlocked = plan.women_only && user && user.gender !== "female";

  const sendInterest = () =>
    requireAuth("say you're interested", () =>
      requireCompleteProfile(async () => {
        if (!user) return;
        setBusy(true);
        setError(null);
        const err = await expressInterest(plan.id, user.id, note);
        setBusy(false);
        if (err) return setError(err);
        setComposer(false);
        setNote("");
        onChange?.({ viewer_interested: true, interest_count: plan.interest_count + 1 });
      })
    );

  const undoInterest = async () => {
    if (!user) return;
    setBusy(true);
    const err = await withdrawInterest(plan.id, user.id);
    setBusy(false);
    if (err) return setError(err);
    onChange?.({ viewer_interested: false, interest_count: Math.max(0, plan.interest_count - 1) });
  };

  const message = () =>
    requireAuth("message this traveller", async () => {
      setBusy(true);
      setError(null);
      try {
        const roomId = await getOrCreateDirectUserChat(plan.user_id);
        router.push(`/messages?room=${roomId}`);
      } catch (e) {
        setError(e instanceof Error ? e.message.replace(/^ERROR:\s*/, "") : "Couldn't open chat.");
        setBusy(false);
      }
    });

  const block = () =>
    requireAuth("block this traveller", async () => {
      if (!user) return;
      if (!window.confirm(`Block ${plan.first_name}? You won't see each other's plans or be able to message each other.`)) return;
      const err = await blockUser(user.id, plan.user_id);
      setMenu(false);
      if (err) return setError(err);
      onBlocked?.(plan.user_id);
    });

  return (
    <div>
      {composer && (
        <div className="mb-2.5">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 300))}
            rows={2}
            placeholder={`Say hi to ${plan.first_name} (optional) — e.g. your dates, style, budget`}
            className="w-full resize-none rounded-xl border border-border-input px-3 py-2 text-[13px] outline-none focus:border-primary"
          />
        </div>
      )}
      {error && <p className="mb-2 text-[12px] font-semibold text-danger">{error}</p>}
      <div className="flex items-center gap-2">
        {plan.viewer_interested ? (
          <button
            onClick={undoInterest}
            disabled={busy}
            className="flex-1 rounded-full bg-trust-bg py-2.5 text-[13px] font-bold text-trust-fg hover:opacity-90"
            title="Tap to withdraw"
          >
            ✓ Interested
          </button>
        ) : womenOnlyBlocked ? (
          <span className="flex-1 rounded-full bg-surface-tint py-2.5 text-center text-[12.5px] font-semibold text-text-muted">
            Women-only plan
          </span>
        ) : (
          <button
            onClick={() => (composer ? sendInterest() : setComposer(true))}
            disabled={busy}
            className="flex-1 rounded-full bg-primary py-2.5 text-[13px] font-bold text-white transition-transform hover:scale-[1.02] hover:bg-primary-hover disabled:opacity-60"
          >
            {busy ? "…" : composer ? "Send" : "I'm interested"}
          </button>
        )}
        <button
          onClick={message}
          disabled={busy}
          aria-label={`Message ${plan.first_name}`}
          className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-surface-tint text-[16px] hover:bg-surface-hover"
        >
          💬
        </button>
        <div className="relative">
          <button
            onClick={() => setMenu((v) => !v)}
            aria-label="More actions"
            aria-expanded={menu}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-tint text-[18px] leading-none text-text-secondary hover:bg-surface-hover"
          >
            ⋯
          </button>
          {menu && (
            <div className="absolute right-0 bottom-12 z-20 w-[200px] rounded-2xl border border-border bg-surface p-1.5 shadow-[0_16px_40px_-12px_oklch(20%_0.02_255/0.3)]">
              <div className="px-2 py-1.5">
                <FollowButton targetUserId={plan.user_id} />
              </div>
              <Link href={`/profile/${plan.user_id}`} className="block rounded-xl px-3 py-2 text-[13px] hover:bg-surface-hover">
                View profile
              </Link>
              <button
                onClick={() =>
                  requireAuth("report this traveller", () => {
                    setMenu(false);
                    setReporting(true);
                  })
                }
                className="block w-full rounded-xl px-3 py-2 text-left text-[13px] hover:bg-surface-hover"
              >
                🚩 Report
              </button>
              <button onClick={block} className="block w-full rounded-xl px-3 py-2 text-left text-[13px] text-danger hover:bg-surface-hover">
                ⛔ Block {plan.first_name}
              </button>
            </div>
          )}
        </div>
      </div>
      {reporting && <ReportModal contentType="user" contentId={plan.user_id} onClose={() => setReporting(false)} />}
    </div>
  );
}
