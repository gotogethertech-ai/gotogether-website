import Link from "next/link";
import type { PlanningStatus } from "@/lib/planning";

/**
 * Automatic planning progress for one trip.
 *  - "card"    home page: trip title, stage, bar, next step
 *  - "compact" top of the trip chat: one slim row
 *  - "full"    trip page: bar + every step as a checklist
 */
export function PlanningProgress({
  status,
  tripId,
  title,
  destination,
  variant = "card",
}: {
  status: PlanningStatus;
  tripId: string;
  title?: string;
  destination?: string | null;
  variant?: "card" | "compact" | "full";
}) {
  const bar = (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[oklch(93%_0.01_255)]" role="progressbar" aria-valuenow={status.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Planning progress">
      <div
        className="h-full rounded-full bg-[linear-gradient(90deg,oklch(60%_0.17_255),oklch(65%_0.15_185))] transition-[width] duration-700"
        style={{ width: `${Math.max(4, status.percent)}%` }}
      />
    </div>
  );

  if (variant === "compact") {
    return (
      <Link
        href={`/trips/${tripId}#plan`}
        className="flex items-center gap-3 border-b border-border-divider bg-[oklch(98%_0.01_255)] px-4 py-2.5 hover:bg-surface-hover"
        title="Open trip planning"
      >
        <span className="flex-none rounded-full bg-tile-blue px-2.5 py-1 text-[11.5px] font-bold text-primary">
          {status.emoji} {status.label}
        </span>
        <div className="min-w-0 flex-1">
          {bar}
          <p className="mt-1 truncate text-[11.5px] text-text-tertiary">{status.next}</p>
        </div>
        <span className="flex-none text-[12px] font-bold text-text-secondary">{status.percent}%</span>
      </Link>
    );
  }

  if (variant === "card") {
    return (
      <Link
        href={`/trips/${tripId}#plan`}
        className="block rounded-[20px] bg-surface p-4 ring-1 ring-border transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-18px_oklch(20%_0.04_255/0.4)]"
      >
        <div className="mb-2 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[14.5px] font-bold">{title}</p>
            {destination && <p className="truncate text-[12px] text-text-muted">📍 {destination}</p>}
          </div>
          <span className="flex-none rounded-full bg-tile-blue px-2.5 py-1 text-[11.5px] font-bold text-primary">
            {status.emoji} {status.label}
          </span>
        </div>
        {bar}
        <div className="mt-2 flex items-center justify-between gap-3 text-[12px]">
          <span className="truncate text-text-tertiary">{status.next}</span>
          <span className="flex-none font-bold text-text-secondary">{status.percent}%</span>
        </div>
      </Link>
    );
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-tile-blue px-3 py-1 text-[12.5px] font-bold text-primary">
          {status.emoji} {status.label}
        </span>
        <span className="text-[13px] font-bold text-text-secondary">{status.percent}% planned</span>
      </div>
      {bar}
      <p className="mt-2 text-[13px] font-semibold text-text-secondary">👉 {status.next}</p>
      <ol className="mt-4 grid gap-2 sm:grid-cols-2">
        {status.steps.map((s) => (
          <li key={s.key} className={`flex items-start gap-2.5 rounded-xl px-3 py-2 ${s.done ? "bg-trust-bg" : "bg-surface-tint"}`}>
            <span aria-hidden className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full text-[11px] font-bold ${s.done ? "bg-trust-fg text-white" : "bg-white text-text-muted ring-1 ring-border"}`}>
              {s.done ? "✓" : ""}
            </span>
            <span>
              <span className={`block text-[13px] font-semibold ${s.done ? "text-trust-fg" : "text-text-secondary"}`}>{s.label}</span>
              <span className="block text-[11.5px] text-text-muted">{s.hint}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
