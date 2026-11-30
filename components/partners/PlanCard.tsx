import Link from "next/link";
import type { ReactNode } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import { bestCoverImage, placeholderForDestination } from "@/lib/stock-photos";
import { formatPlanBudget, formatPlanDates, genderLabel, styleMeta, type BrowsePlanRow } from "@/lib/travel-plans";

/**
 * A traveller's "I want to go to X around these dates" card. Shows a
 * destination photo strip, the person (first name, age, gender, badges),
 * dates, budget, travel styles and their note. `actions` renders the
 * viewer-specific buttons (I'm interested / Message / Follow).
 */
export function PlanCard({
  plan,
  actions,
  matchLabel,
  compact = false,
}: {
  plan: BrowsePlanRow;
  actions?: ReactNode;
  matchLabel?: string | null;
  compact?: boolean;
}) {
  const budget = formatPlanBudget(plan.budget_min, plan.budget_max);
  const gender = genderLabel(plan.gender);
  const verified = plan.verification_status === "id_verified";
  const cover = bestCoverImage({ destinationName: plan.destination_name });

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[22px] bg-surface shadow-[0_1px_2px_oklch(20%_0.02_255/0.06),0_8px_24px_-14px_oklch(20%_0.02_255/0.2)] ring-1 ring-border/70 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_40px_-18px_oklch(20%_0.04_255/0.35)]">
      <div className={`relative w-full overflow-hidden ${compact ? "h-[92px]" : "h-[112px]"}`}>
        <SmartImage
          src={cover}
          alt=""
          fill
          sizes="380px"
          fallbackSrc={placeholderForDestination(plan.destination_name)}
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,oklch(15%_0.03_255/0.75),oklch(15%_0.03_255/0.15))]" />
        <div className="absolute inset-0 flex flex-col justify-center px-4 text-white">
          <p className="text-[11px] font-semibold tracking-wide text-white/75 uppercase">Wants to go to</p>
          <h3 className="font-display text-[20px] leading-tight font-bold">{plan.destination_name}</h3>
          <p className="text-[12.5px] font-medium text-white/90">🗓️ {formatPlanDates(plan.start_date, plan.end_date, plan.flexible_days)}</p>
        </div>
        {matchLabel && (
          <span className="absolute top-3 right-3 rounded-full bg-[oklch(75%_0.16_145)] px-2.5 py-1 text-[11px] font-bold text-[oklch(25%_0.08_145)]">
            ✨ {matchLabel}
          </span>
        )}
        {plan.women_only && !matchLabel && (
          <span className="absolute top-3 right-3 rounded-full bg-[oklch(70%_0.15_350)] px-2.5 py-1 text-[11px] font-bold text-white">
            Women only
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <Link href={`/profile/${plan.user_id}`} className="mb-3 flex items-center gap-3">
          <span className="relative h-11 w-11 flex-none overflow-hidden rounded-full bg-surface-avatar">
            {plan.avatar_url ? (
              <SmartImage src={plan.avatar_url} alt="" fill sizes="44px" className="object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center font-display text-[16px] font-bold text-text-secondary">
                {plan.first_name.slice(0, 1).toUpperCase()}
              </span>
            )}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-[14.5px] font-bold text-text-primary">
              <span>
                {plan.first_name}
                {plan.age ? <span className="font-medium text-text-tertiary">, {plan.age}</span> : null}
              </span>
              {verified && (
                <span title="ID verified by GoTogether" className="rounded-full bg-trust-bg px-1.5 py-0.5 text-[10px] font-bold text-trust-fg">
                  ✓ ID
                </span>
              )}
            </span>
            <span className="block text-[12px] text-text-muted">
              {[gender, plan.trust_score !== null ? `Trust ${Number(plan.trust_score).toFixed(1)}` : "New traveller"]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
        </Link>

        <div className="mb-3 flex flex-wrap gap-1.5">
          {plan.travel_styles.slice(0, compact ? 3 : 5).map((s) => {
            const m = styleMeta(s);
            return (
              <span key={s} className="rounded-full bg-surface-tint px-2.5 py-1 text-[11.5px] font-semibold text-text-secondary">
                {m ? `${m.emoji} ${m.label}` : s}
              </span>
            );
          })}
          {budget && (
            <span className="rounded-full bg-[oklch(96%_0.03_145)] px-2.5 py-1 text-[11.5px] font-semibold text-trust-fg">💰 {budget}</span>
          )}
          {plan.group_size_wanted && (
            <span className="rounded-full bg-tile-blue px-2.5 py-1 text-[11.5px] font-semibold text-primary">
              👥 Group of {plan.group_size_wanted}
            </span>
          )}
        </div>

        {plan.note && !compact && (
          <p className="mb-3 line-clamp-3 text-[13px] leading-relaxed text-text-tertiary">&ldquo;{plan.note}&rdquo;</p>
        )}

        <div className="mt-auto">
          {plan.interest_count > 0 && (
            <p className="mb-2 text-[11.5px] font-semibold text-text-muted">
              {plan.interest_count} traveller{plan.interest_count === 1 ? "" : "s"} interested
            </p>
          )}
          {actions}
        </div>
      </div>
    </article>
  );
}
