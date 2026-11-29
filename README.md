# GoTogether — gotogether.in

**Don't just travel. Find your people.** GoTogether is a travel community where
people find trips, find travel partners, share travel stories (Clicks), and
travel with people they can learn about first.

## Stack

- **Next.js 16** (App Router, React 19, `proxy.ts` instead of middleware). Read
  `node_modules/next/dist/docs/` before changing framework-level code. APIs
  differ from older Next versions.
- **Supabase**: Postgres + RLS, Auth (Google OAuth), Storage, Realtime (chat).
- **Tailwind CSS 4**: design tokens live in `app/globals.css`.
- **PostHog**: analytics (`instrumentation-client.ts`).

## Running locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

| Variable | Where | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | client + server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client + server | anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | used by `/api/admin/create-user` and `/api/account/delete`. Never prefix with `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_SITE_URL` | optional | defaults to `https://gotogether.in` |
| `NEXT_PUBLIC_POSTHOG_KEY` / `NEXT_PUBLIC_POSTHOG_HOST` | optional | analytics |

## Database migrations

Earlier migrations (001–064) were applied directly in the Supabase dashboard
and are not in this repo. **New migrations live in `supabase/migrations/`** and
must be applied in filename order (Supabase SQL editor or `supabase db push`)
**before** deploying the code that depends on them. The UI hides features
whose tables are missing, so deploying code first won't break the site.

## Project layout

```
app/                 routes (App Router). *Client.tsx = client component for that route
  admin/             staff panel (users, verification, reports, trips, companies, …)
  api/               server routes that need the service-role key
components/          shared UI (ui/, trip/, clicks/, profile/, home/, …)
lib/
  real-*.ts          Supabase reads/writes per feature (browser client)
  *-server.ts        server-only reads (cookie or public client)
  supabase/          clients + generated database.types.ts
supabase/migrations/ SQL migrations added after the repo was created
proxy.ts             refreshes the Supabase session cookie on each request
```

## Scripts

- `npm run dev`: dev server
- `npm run build`: production build
- `npm run lint`: ESLint
- `npx tsc --noEmit`: type check (run `npx next typegen` first on a fresh clone)
