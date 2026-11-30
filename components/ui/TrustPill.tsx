import { TRUST_DISCLAIMER } from "@/lib/trust";

/**
 * Small trust indicator for cards: "⭐ 8.4 Trust" once someone has been
 * reviewed, "🌱 New traveller" before that. The tooltip carries the
 * not-a-safety-guarantee note.
 */
export function TrustPill({ trust, className = "" }: { trust: string | number | null | undefined; className?: string }) {
  const value = typeof trust === "number" ? trust : trust && trust !== "New" ? Number(trust) : NaN;
  const isNew = Number.isNaN(value);
  return (
    <span
      title={TRUST_DISCLAIMER}
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
        isNew ? "bg-surface-tint text-text-tertiary" : "bg-trust-bg text-trust-fg"
      } ${className}`}
    >
      {isNew ? "🌱 New traveller" : `⭐ ${value.toFixed(1)} Trust`}
    </span>
  );
}
