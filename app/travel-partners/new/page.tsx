import { redirect } from "next/navigation";

/**
 * Posting a separate "travel plan" has been merged into Plan a trip:
 * everyone picks a place + month, sees groups already forming, and joins
 * one or starts their own. Old links land in the single flow.
 */
export default async function NewPlanRedirect({ searchParams }: { searchParams: Promise<{ destination?: string }> }) {
  await searchParams;
  redirect("/create-trip");
}
