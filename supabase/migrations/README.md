# New database migrations

Apply these **in order** in the Supabase SQL editor (or `supabase db push`)
**before** deploying the matching code. Until they're applied, the related
features hide themselves or show "launching soon". Nothing breaks.

| File | What it adds |
|---|---|
| `20261129000100_travel_partners.sql` | Find Travel Partners: `travel_plans`, `travel_plan_interests`, `user_blocks`, `browse_travel_plans()`, `my_plan_matches()`, match/interest notifications, women-only rules, rate limits, and a guard that stops direct messages between blocked users |
| `20261129000200_trip_media.sql` | Trip photo/video gallery: `trip_media` table plus the public `trip-media` storage bucket and its policies |
| `20261129000300_trust_journey_notifications.sql` | `trust_summary()` (no default score), destination geography (state, kinds, lat/lng, seeded for launch destinations), `visited_places`, `bucket_list`, `travel_journey()`, `admin_set_destination_geo()`, and notification triggers for join requests, approvals, cancellations, new messages and verification decisions |
| `20261206000100_month_matching_date_poll.sql` | **Month-based matching:** removes exact dates from existing open community trips and keeps their month. Originals are backed up in `trip_dates_backup`, with a restore query at the bottom of the file. Partner trips keep their fixed dates. Also adds the group **date poll** (`trip_date_options`, `trip_date_votes`, `trip_date_poll()`, `confirm_trip_dates()`) and its notifications. |
| `20261210000100_group_planning.sql` | **Group planning:** budget and custom polls (`trip_polls`, `trip_poll_options`, `trip_poll_votes`, `apply_budget_poll()`), participation (`trip_participation`: in, maybe or out), the shared itinerary (`trip_itinerary_items`), organiser milestones (`trip_planning`), and `trip_planning_signals_for()` / `my_trip_ids_for_planning()` for the automatic planning status. Only the trip's organiser and accepted members can see any of it. |
| `20261211000100_welcome_message.sql` | **Welcome message:** every new member gets a direct message from the official GoTogether account chosen in Admin → Settings (`send_welcome_dm()`, triggered on sign-up). Also adds `send_welcome_to_existing()` to welcome existing members once, `admin_set_welcome_settings()` / `admin_welcome_status()`, the `welcome_messages_sent` log so nobody gets it twice, and an exemption from the chat rate limit for the official account. |

Every file is safe to re-run. All of them were tested against Postgres 16
with a stand-in for the existing schema (RLS, triggers, re-runs).

## After applying

1. **Regenerate types** (optional; hand-written types are already in
   `lib/supabase/database.types.ts`):
   `npx supabase gen types typescript --project-id <id> > lib/supabase/database.types.ts`
2. **Hero video (optional):** Admin → Settings → "Homepage hero video". If
   saving fails with a key error, your `admin_set_site_setting` RPC is
   restricted to the WhatsApp key; allow `hero_video_url` too.
3. **Notifications:** if your database already had its own notification
   triggers for join requests or messages, the new triggers skip identical
   notifications created in the last 2 minutes. Still, drop the old ones to
   avoid near-duplicates.
4. **Destinations:** check the state, kinds and coordinates on the seeded
   rows. Any destination they don't cover won't appear on travel maps until
   it has a state and coordinates.
