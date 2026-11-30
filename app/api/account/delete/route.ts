import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Self-service account deletion (Settings → Delete account).
 *
 * The signed-in user is identified ONLY from their session cookie — the
 * request body is just a typed "DELETE" confirmation, never a user id.
 *
 * What happens, in order (service-role client, bypasses RLS):
 *  1. public.users: personal fields wiped, name → "Deleted user",
 *     deleted_at set (the same marker admin "remove user" uses, so every
 *     existing deleted_at filter already hides the profile).
 *  2. Their Clicks → status "deleted".
 *  3. Their draft / live trips → "cancelled" (cancelled_by_role
 *     organizer) so nobody can keep requesting to join a trip whose host
 *     is gone. Completed trips are kept for co-travellers' history.
 *  4. Their pending / waitlisted join requests → "withdrawn".
 *  5. Their follow edges are removed.
 *  6. auth.users soft-deleted (Supabase anonymises the identity and the
 *     person can no longer sign in), keeping foreign keys (messages,
 *     reviews, past trips) intact for other people's history.
 */
export async function POST(request: Request) {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceRoleKey || !url) {
    return NextResponse.json(
      { error: "Account deletion is temporarily unavailable. Please contact support." },
      { status: 500 }
    );
  }

  const body = await request.json().catch(() => null);
  if (body?.confirm !== "DELETE") {
    return NextResponse.json({ error: 'Type "DELETE" to confirm.' }, { status: 400 });
  }

  const sessionClient = await createServerSupabaseClient();
  const {
    data: { user },
  } = await sessionClient.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const admin = createAdminClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const now = new Date().toISOString();
  const uid = user.id;

  const { error: profileError } = await admin
    .from("users")
    .update({
      name: "Deleted user",
      initials: "DU",
      bio: null,
      avatar_url: null,
      phone: null,
      email: null,
      date_of_birth: null,
      gender: null,
      drinking_preference: null,
      smoking_preference: null,
      deleted_at: now,
    })
    .eq("id", uid);
  if (profileError) {
    return NextResponse.json({ error: "Could not delete your account. Please try again." }, { status: 500 });
  }

  // Best-effort cleanup — each step is independent; a failure in one
  // shouldn't leave the person half-deleted with a live login.
  await Promise.allSettled([
    admin.from("clicks").update({ status: "deleted" }).eq("user_id", uid),
    admin
      .from("trips")
      .update({
        status: "cancelled",
        cancelled_at: now,
        cancelled_by_role: "organizer",
        cancellation_reason: "Organizer deleted their account",
      })
      .eq("organizer_id", uid)
      .in("status", ["draft", "live"]),
    admin
      .from("join_requests")
      .update({ status: "withdrawn", decided_at: now })
      .eq("user_id", uid)
      .in("status", ["pending", "waitlisted"]),
    admin.from("user_follows").delete().or(`follower_id.eq.${uid},followee_id.eq.${uid}`),
  ]);

  await admin.from("audit_logs").insert({
    actor_id: uid,
    action: "user_self_deleted",
    entity_type: "user",
    entity_id: uid,
    new_value: { deleted_at: now },
  });

  const { error: authError } = await admin.auth.admin.deleteUser(uid, true);
  if (authError) {
    return NextResponse.json(
      { error: "Your profile was removed, but sign-in could not be disabled. Please contact support." },
      { status: 500 }
    );
  }

  await sessionClient.auth.signOut().catch(() => undefined);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
