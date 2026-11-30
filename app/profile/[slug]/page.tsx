import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRealProfileByIdServer, looksLikeUserId } from "@/lib/real-profile-server";
import { PublicProfileClient } from "./PublicProfileClient";

// Profiles are real Supabase users looked up by id on every request
// (the lookup reads the session cookie, so the route must be dynamic).
export const dynamic = "force-dynamic";

async function resolveProfile(slug: string) {
  if (!looksLikeUserId(slug)) return null;
  return getRealProfileByIdServer(slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const profile = await resolveProfile(slug);
  if (!profile) return { title: "Profile not found — GoTogether" };
  return { title: `${profile.name} — GoTogether` };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const profile = await resolveProfile(slug);
  if (!profile) notFound();

  return <PublicProfileClient profile={profile} />;
}
