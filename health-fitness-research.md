# Health/Fitness Tab — Research

Tracking personal health data (heart rate, sleep, activities) from **Strava** and
**Garmin Connect** in the dashboard. Researched 2026-12-08.

## 0. Naming collision — resolve first

`/api/health` + `src/lib/health.ts` + `pipeline-health.md` already exist, but they
are **pipeline/system health** (job staleness, disk usage, service probes). A body-health
tab named "health" would collide at the route, file, and concept level.

Recommendation: name the new feature **`/fitness`** (`src/lib/fitness/`,
`src/app/api/fitness/`). Sidebar label "Fitness" or "Health" — user-facing label is
free, internal paths should say fitness.

## 1. The two sources are complementary, not redundant

| Data | Garmin Connect | Strava |
|---|---|---|
| Resting HR (24/7) | yes — the core metric | no |
| Continuous HR timeline | yes (`get_heart_rates`) | no |
| Sleep (stages, score) | yes | no |
| HRV / stress / Body Battery | yes | no |
| SpO2, respiration, steps | yes | no |
| Activities w/ HR streams | yes (recorded on watch) | yes — the canonical activity store |
| HR/power zones | no | yes (`/athlete/zones`) |
| Activity social/meta (kudos, segments) | no | yes |
| Official API for personal use | **no** — unofficial only | yes, free |

**Garmin = wellness source, Strava = activity source.** If only one is built first,
Garmin carries most of the "health dashboard" value (resting HR trends, sleep, Body
Battery). Strava adds activity detail and is far easier to integrate legitimately.

## 2. Strava — official, straightforward

- **API**: REST v3, OAuth 2.0. Create app at strava.com/settings/api.
  **Requires a Strava subscription to create an app** (as of current docs).
- **Single-player mode**: new apps start with athlete capacity 1 — only your own
  account can connect. Perfect for this use case; no review needed.
- **Tokens**: access token expires every 6h; refresh token is long-lived.
  Standard `POST /oauth/token` refresh flow — same shape as Plaid/others here.
- **Scopes needed**: `read_all` + `profile:read_all` + `activity:read_all`
  (private activities need `activity:read_all`, not just `read`).
- **Key endpoints**:
  - `GET /athlete/activities` — activity list (summary: distance, time, avg/max HR, suffer score)
  - `GET /activities/{id}/streams?keys=heartrate,watts,time` — per-second HR within an activity
  - `GET /athlete/zones` — configured HR/power zones (for zone-time breakdowns)
  - `GET /athletes/{id}/stats` — totals (only Everyone-visibility activities — mostly useless; compute own totals instead)
  - **Webhooks** — push events on new activity; avoids polling. Needs a public URL,
    so polling every few hours from a job is simpler for a local dashboard.
- **Rate limits**: 100 read req/15min, 1000 read req/day default — trivially fine
  for one athlete with hourly sync.
- **What it can't give**: resting HR, sleep, anything not tied to a recorded activity.

## 3. Garmin — no official path for personal data; unofficial library is mature

- **Official Garmin Health API**: enterprise/B2B only, requires approval and a
  business use case. Not viable for a personal dashboard.
- **`python-garminconnect`** (cyberjunky, PyPI `garminconnect`, v0.3.x, actively
  maintained) is the de-facto standard:
  - Auth: same mobile SSO flow as the official app. Email+password once, MFA prompt
    if enabled, then OAuth tokens cached at `~/.garminconnect/garmin_tokens.json`
    and **auto-refresh indefinitely**. Credentials not needed after first login.
  - 98 daily-health methods. Verified-relevant:
    - `get_heart_rates(cdate)` — intraday HR incl. resting
    - `get_daily_heart_rate_stats(start, end)` — resting/min/max per day, range in one call
    - `get_rhr_daily(start, end)` / `get_week_average_resting_hr()`
    - `get_sleep_data(cdate)`, `get_daily_body_battery_stats(start, end)`,
      `get_daily_stress_stats`, `get_daily_steps`, SpO2, respiration, intensity minutes
    - `get_stats_averages(start, end)` — averages over range (cheap for tiles)
  - Risk notes: unofficial, against ToS in theory; account bans are rare in practice
    (widely used by Home Assistant). Rate limiting exists — sync a few times/day,
    not per-minute. MFA if enabled means first login is interactive.
- **Node alternative**: `garmin-connect` npm package exists but is less complete
  and less maintained than the Python lib. Not recommended as primary.

## 4. Recommended architecture (fits existing patterns)

Mirrors the finance/Plaid design: jobs sync into SQLite, UI reads only the DB.
No live upstream calls from page renders.

```
┌─ garmin-sync job (Python sidecar, 3-4×/day) ─┐   ┌─ strava-sync job (TS, hourly-ish) ─┐
│ python-garminconnect → pulls yesterday/today │   │ OAuth refresh → /athlete/activities │
│   HR stats, sleep, body battery, stress      │   │ + HR streams for new activities     │
└──────────────┬───────────────────────────────┘   └──────────────┬──────────────────────┘
               ▼                                                  ▼
        prisma HealthDay / FitnessActivity tables (SQLite)
               ▼
        /api/fitness/* routes → /fitness tab (tiles + trend charts)
```

- **Python sidecar**: small script (`scripts/garmin-sync.py`) executed by the job
  runner (`child_process`), reads tokens from `~/.garminconnect`, writes JSON to
  stdout or directly upserts into SQLite via the prisma DB file. The dashboard
  already ships Python-independent TS jobs, so this is the one place Python leaks
  in — justified because the npm Garmin ecosystem is strictly worse.
  Alternative if Python is unacceptable: port the mobile-SSO token flow to TS
  (documented in the lib) — doable but re-implementing an actively-moving target.
- **Strava in TS**: `src/lib/fitness/strava.ts` — client/refresh logic mirroring
  `src/lib/finance/plaid.ts` storage patterns (tokens in `Setting` table or env).
  OAuth dance is one-time manual: visit authorize URL, paste redirect code into
  Settings → Fitness. After that, 6h-token refresh is fully automatic.
- **Storage sketch**:
  - `FitnessDay` — date, restingHr, minHr, maxHr, hrv, stressAvg, bodyBatteryHigh/Low,
    sleepScore, sleepSeconds, steps, spo2 — one row/day, upserted (idempotent re-sync)
  - `FitnessActivity` — source (garmin/strava), type, start, duration, distance,
    avgHr, maxHr, calories, elevation; HR stream optional blob for detail view
- **UI**: `/fitness` page + Sidebar `HeartPulse` icon entry. Tiles: today's Body
  Battery, resting HR w/ 7-day trend sparkline, sleep score, stress; charts:
  resting-HR trend (30/90d), sleep duration vs score, activity load. Reuse the
  finance chart components if they extract cleanly.

## 5. Risks / open questions

- **Do you have a Garmin watch already syncing to Garmin Connect?** The whole Garmin
  side assumes yes. If data currently lives only on-device or in Strava, value changes.
- **MFA on the Garmin account?** First login is interactive (enter code once);
  tokens then self-refresh. Fine, but means setup can't be fully automated.
- **Strava subscription** — required to even create an API app now. Confirm you have one.
- **ToS**: Garmin usage is unofficial. Mitigate by syncing infrequently (3-4×/day),
  read-only methods only, no aggressive backfill (or throttle it heavily).
- **Overlap**: activities exist in both services (Garmin auto-uploads to Strava).
  Dedupe by start-time+duration or pick Strava as canonical for activities and use
  Garmin only for wellness metrics (recommended — simpler).

## 6. Suggested build order

1. **Strava** (official, low risk, quick win): OAuth flow in Settings, `strava-sync`
   job, activities table, basic tab with activity list + HR zone charts.
2. **Garmin wellness** (the actual health data): python sidecar, `FitnessDay` table,
   resting-HR/sleep/Body-Battery tiles and trends.
3. Polish: correlations (resting HR vs training load), morning-briefing integration
   ("resting HR 52, sleep 7h21 score 84 — good day to train").
