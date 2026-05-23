# Clinical Trial Tracker

A lightweight web app to search clinical trials by condition and filter by city/country.

## Features
- Search by condition (required)
- Filter by location (country and/or city)
- View trial details:
  - Overall status
  - Brief summary
  - NCT ID
- Direct link to each trial on ClinicalTrials.gov
- Sticky details panel with card-based results
- Navigation tabs: Search, Favorites, Profile
- Real authentication via Supabase Google OAuth

## Run locally
1. Copy `.env.example` to `.env`.
2. Fill in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Run `npm install`.
4. Run `npm run dev`.

## Supabase auth setup
1. Create a Supabase project.
2. In Supabase Dashboard, go to **Project Settings -> API**.
3. Copy:
   - Project URL
   - `anon` public key
4. In Supabase Dashboard, go to **Authentication -> Providers -> Google** and enable Google.
5. Configure Google OAuth credentials and add your app URL as redirect URI.
6. Put URL + anon key in `.env` and run the app.
7. Sign in with **Continue with Google**.

Notes:
- Favorites are stored locally per authenticated email for now.

## Data source
ClinicalTrials.gov API v2:
- Endpoint: `https://clinicaltrials.gov/api/v2/studies`
- Query currently uses `query.cond`

## Automated email updates (backend scaffold)
This repo now includes a Supabase backend worker scaffold:
- Migration: `supabase/migrations/202602160001_trial_update_email_jobs.sql`
- Edge Function: `supabase/functions/trial-update-worker/index.ts`
- Supabase config: `supabase/config.toml`

### Deploy steps
1. Install and login to Supabase CLI.
2. Link project:
   - `supabase link --project-ref <your-project-ref>`
3. Run migration:
   - `supabase db push`
4. Set function secrets:
   - `supabase secrets set RESEND_API_KEY=<your_resend_api_key>`
   - `supabase secrets set EMAIL_FROM="Trial Tracker <updates@yourdomain.com>"`
5. Deploy function:
   - `supabase functions deploy trial-update-worker`
6. Schedule it in Dashboard:
   - Edge Functions -> `trial-update-worker` -> Schedules
   - Example cron: `0 */6 * * *` (every 6 hours)

### Trigger manually (optional)
- `supabase functions invoke trial-update-worker --no-verify-jwt`
- For one user:
  - `supabase functions invoke trial-update-worker --no-verify-jwt --body '{"userId":"<uuid>"}'`
