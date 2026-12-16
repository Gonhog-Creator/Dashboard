# Pipeline Health — Assessment & Design

Status of every automated pipeline feeding the dashboard, what already
exposes health signals, and what the unified health surface should add.

## 1. What exists today

### 1.1 Job runner (the backbone)

`src/lib/jobs/scheduler.ts` — in-process node-cron scheduler.

- 11 registered jobs (`src/lib/jobs/index.ts`):

  | key | schedule | purpose |
  |---|---|---|
  | `fits-scan` | hourly | scan FITS library into AstroTarget/AstroSession |
  | `weather` | — | fetch imaging-night weather |
  | `morning-briefing` | 06:00 | AI briefing → Report table |
  | `science-news` | — | science news digest |
  | `github` | — | GitHub notifications/activity |
  | `finance-sync` | — | Plaid transaction sync |
  | `finance-snapshot` | — | daily balance snapshot |
  | `coc-poll` | — | Clash of Clans polling |
  | `coc-snapshot` | — | clan/member snapshots |
  | `coc-games` | — | clan games tracking |
  | `coc-meta` | — | meta/locale data |

- **Already tracked in DB**: `Job` rows carry `lastRunAt`, `lastStatus`,
  `lastMessage`, `enabled`, `schedule`; `JobRun` keeps per-run history
  (status: running/ok/error/interrupted).
- **Zombie cleanup at boot**: runs left in `running` when the process dies
  are flipped to `interrupted` on startup. Good.
- **Overlap protection**: a job won't start if an instance is already
  running. Good.
- `/api/jobs` — GET returns all jobs + last 5 runs each; POST manually
  triggers a run.

### 1.2 Hardware/OS probes

`src/lib/system.ts` → `/api/system`:

- CPU % (rolling delta), memory, uptime, hostname
- **All disk letters A–Z** via `fs.statfsSync` — total/free/usedPct per drive
  (covers D:\Photography, F:\Archive automatically)
- GPU via `nvidia-smi` — util, temp, VRAM (the RTX 4070)

### 1.3 Service probes

- `/api/enigma/status` — 2s-timeout liveness probe for the Enigma lab
  (FastAPI on 127.0.0.1:5340). Returns `{ up, status, url, checkedAt }`.
- `/api/enigma/[[...path]]` — reverse proxy embedding the lab UI.

### 1.4 FITS scan specifics

- `fitsScanJob.ts` has the critical safety: **an empty scan never wipes
  existing data** (drive unreachable → keep rows, report why).
- `/api/astro/scan/progress` — live progress for the UI.

## 2. Gaps (the problem #3 solves)

1. **Immich is a bookmark, not an integration.** `QuickLinks.tsx` links to
   `localhost:2283` and that's it. No liveness probe, no indexing stats, no
   asset counts — despite Immich being the largest data pipeline on the box
   (~4TB photos + FITS).
2. **Photo-AI (localhost:8080) has no probe either.** Same treatment as
   Enigma's status endpoint is missing.
3. **Silence is indistinguishable from health.** If the dashboard process
   itself dies, jobs simply stop — `lastRunAt` goes stale but nothing flags
   it. A job that hasn't run in 3× its schedule interval is *de facto* broken
   even if its last status was `ok`.
4. **No aggregation.** Job health, disk pressure, GPU, and service probes
   are three separate APIs with no combined verdict. The user must open the
   jobs panel and eyeball timestamps.
5. **Disk usage is visible but never interpreted.** D:\ filling up kills the
   FITS pipeline and Immich silently; nothing warns at 85/95%.
6. **The empty-scan safety fires silently.** When `fits-scan` keeps old data
   because a drive was unreachable, the job reports "ok" — a degraded state
   recorded as success.

## 3. Proposed design

### 3.1 `GET /api/health` — single aggregation endpoint

Returns one structured verdict computed from existing data, no new
collection needed:

```json
{
  "verdict": "ok" | "degraded" | "down",
  "checkedAt": "...",
  "jobs": [
    {
      "key": "fits-scan",
      "status": "ok" | "stale" | "error" | "never-run" | "disabled",
      "lastRunAt": "...",
      "expectedIntervalMin": 60,
      "overdueBy": null
    }
  ],
  "services": [
    { "name": "immich",   "up": true,  "latencyMs": 42 },
    { "name": "photo-ai", "up": false, "latencyMs": null },
    { "name": "enigma",   "up": true,  "latencyMs": 18 }
  ],
  "disks": [
    { "drive": "D:\\", "usedPct": 87, "level": "warn" }
  ],
  "gpu": { "util": 12, "temp": 44 }
}
```

**Staleness rule**: parse each job's cron to a rough interval; a job is
`stale` when `now - lastRunAt > 2 × interval` (2 missed runs, not 3 —
faster detection, still tolerant of one overlap-skip).

**Degraded scan detection**: treat the `fits-scan` keep-existing-data
message as a degraded state. Cleanest implementation: `runFitsScan` throws
a typed `DegradedError` that `executeJob` records as a distinct
`lastStatus = "degraded"` instead of overloading the message string.

**Disk levels**: warn ≥ 85%, critical ≥ 95%.

### 3.2 Immich integration (new, read-only)

`src/lib/immich/client.ts` using the Immich server API
(`IMMICH_URL`, `IMMICH_API_KEY` env vars):

- `GET /api/server/ping` — liveness (no auth needed)
- `GET /api/server/statistics` — total assets, photos, videos, storage usage
- Queue/indexing depth is admin-only and version-dependent; defer. Asset
  count growth over time is a perfectly good indexing proxy: if
  `statistics` doesn't change for days while new photos exist, indexing is
  stuck.

Photo-AI gets the same cheap probe pattern as Enigma
(`PHOTO_AI_URL ?? http://localhost:8080`).

### 3.3 Panel UI

A thin status strip, not a full panel:

- One row per service: green/yellow/red dot + name + last-ok time.
- Jobs condensed into a single worst-case dot ("jobs: 10 ok, 1 stale")
  expanding to the list on click, linking to the existing jobs panel.
- Disk bars only when ≥ 80% — quiet when healthy.
- Polls `/api/health` every 60s; cheap because the endpoint reads DB rows
  and runs 2s-timeout probes in parallel.

### 3.4 Self-monitoring (optional, later)

The endpoint can't report the dashboard's own death. Cheap fix: a
`heartbeat` row written every minute by the scheduler; thin clients
(phone/laptop browsers) can already see stale data because they load the
dashboard — if the page itself is unreachable, that's the signal. A true
external watchdog (Tailscale health check, Uptime Kuma, etc.) is outside
this app's scope; document it as a deployment concern.

## 4. Implementation phases

| phase | scope | status |
|---|---|---|
| 1 | `/api/health` aggregation: jobs staleness + disks + service probes | **done** (2026-12-08) |
| 2 | `degraded` job status (DegradedError in scheduler, fits-scan empty-scan, finance-sync partial item failure) + immich/photo-ai probes | **done** (2026-12-08) |
| 3 | Status strip UI component on home grid (`HealthStrip`, `health` widget) | **done** (2026-12-08) |
| 4 | Immich statistics widget (asset counts, storage, growth) | open — needs `IMMICH_API_KEY` |
| 5 | "On this day" strip (separate feature, same client) | open |

Notes on the shipped implementation:

- Staleness skips day-of-month/month-restricted crons (interval heuristic
  returns -1) — e.g. `coc-games` only runs days 22-28, so a simple 2×-interval
  rule false-positives on it.
- Scheduler error capture now flattens cause chains (`describeError`), so
  undici "fetch failed" messages carry their underlying DNS/TLS reason.
- Weather job fix: `fetchTonight` no longer passes `next: { revalidate }` —
  the app's own cache layers cover it and the patched-fetch cache path was
  the prime suspect for cron-context failures. Watch the next few runs.
- Known non-code issues surfaced by the first live run: CoC API 403
  `accessDenied.invalidIp` (API key is IP-bound — update allowed IP in the
  CoC developer portal or use a key scoped to the current IP), disks C/D/F
  at 86–90%. **F:\ is the FITS pipeline drive** (`FITS_SCAN_PATH` = `F:\...\Astrophotography`,
  confirmed against scanned session paths) — F filling up is the pipeline
  killer; D:\ pressure is a separate concern.

Phases 1–3 deliver the core promise: *nothing on this box dies silently
anymore*. Phase 4+ is the photo-surface feature proper.
