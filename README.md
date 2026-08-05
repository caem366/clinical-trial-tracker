# Clinical Trial Tracker

Clinical Trial Tracker, branded in the app as TrialFinder, is a React web app for finding, saving, comparing, and monitoring clinical trials from ClinicalTrials.gov.

## Features

- Search ClinicalTrials.gov API v2 by condition, keyword, sponsor, status, phase, country, city, and recruiting state.
- Parse natural search phrases such as phase, sponsor, country, and recruiting filters.
- Rank results by relevance using condition keywords, recruiting status, phase, country, and city matches.
- View trial details including NCT ID, title, sponsor, phase, status, enrollment, summary, locations, and update dates.
- Save trials to a personal watchlist.
- Compare up to three saved trials side by side.
- Detect saved-trial changes with snapshot comparison.
- Review dashboard analytics and sponsor intelligence.
- Manage profile settings, notification email, email update preference, and dark mode.
- Authenticate with Supabase email/password or Google OAuth.
- Store watchlists in Firebase Firestore when configured, with localStorage fallback.

## In Progress

- Patient Profile + Match Score: structured patient profiles, normalized eligibility fields, and a first-pass scoring utility to rank possible trial fit by condition, age, sex, recruiting status, location, and phase preference.

## Tech Stack

- React 18 + Vite
- Supabase Auth
- Firebase Firestore for watchlist storage
- Optional Express + MongoDB API scaffold
- Supabase Edge Function scaffold for automated email updates
- Recharts for analytics
- ClinicalTrials.gov API v2 as the trial data source

## Project Structure

```text
src/
  App.jsx                         Main authenticated app shell and core workflows
  components/                     Search, results, dashboard, comparison, analytics UI
  services/                       Firebase and watchlist persistence
  utils/                          Trial normalization, query parsing, scoring, snapshots
server/
  server.js                       Express API entry point
  routes/                         Saved trial and trial snapshot routes
  models/                         Mongoose models
supabase/
  migrations/                     Database schema for email-update scaffold
  functions/trial-update-worker/  Scheduled worker for update emails
```

## Environment

Copy `.env.example` to `.env` and configure the services you want to use.

Required for Supabase auth:

```text
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Optional Firebase watchlist storage:

```text
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

Optional Express/MongoDB backend:

```text
MONGODB_URI=
MONGODB_DB_NAME=clinical_trial_tracker
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
```

Optional Supabase email worker:

```text
SUPABASE_SERVICE_ROLE_KEY=
RESEND_API_KEY=
EMAIL_FROM="Trial Tracker <updates@yourdomain.com>"
```

## Run Locally

Install dependencies:

```bash
npm install
```

Start the Vite frontend:

```bash
npm run dev
```

Start the optional Express API:

```bash
npm run server
```

Build for production:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Supabase Auth Setup

1. Create a Supabase project.
2. Go to **Project Settings -> API**.
3. Copy the project URL and anon public key into `.env`.
4. Enable email/password auth if you want email login.
5. Go to **Authentication -> Providers -> Google** and enable Google OAuth if needed.
6. Configure Google OAuth credentials and add your local or deployed app URL as a redirect URL.

## Data Source

Trial search uses ClinicalTrials.gov API v2:

```text
https://clinicaltrials.gov/api/v2/studies
```

The app uses query parameters such as `query.cond`, `query.term`, `query.spons`, `query.id`, and `pageSize`.

## Automated Email Updates

The Supabase worker scaffold can check saved trials and email users when status or last-updated data changes.

Included files:

- `supabase/migrations/202602160001_trial_update_email_jobs.sql`
- `supabase/functions/trial-update-worker/index.ts`
- `supabase/config.toml`

Deploy flow:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
supabase secrets set RESEND_API_KEY=<your_resend_api_key>
supabase secrets set EMAIL_FROM="Trial Tracker <updates@yourdomain.com>"
supabase functions deploy trial-update-worker
```

Then schedule `trial-update-worker` in the Supabase Dashboard. A typical schedule is every 6 hours:

```text
0 */6 * * *
```

Manual trigger:

```bash
supabase functions invoke trial-update-worker --no-verify-jwt
```

Manual trigger for one user:

```bash
supabase functions invoke trial-update-worker --no-verify-jwt --body '{"userId":"<uuid>"}'
```
