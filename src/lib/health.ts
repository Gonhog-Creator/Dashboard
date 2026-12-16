/**
 * Aggregation layer for /api/health. Reads existing state (job rows, system
 * info) and runs cheap liveness probes — collects nothing new itself.
 * See pipeline-health.md for the design.
 */

import { prisma, ensureWal } from "@/lib/db";
import { getSystemInfo } from "@/lib/system";
import { listRegisteredJobs } from "@/lib/jobs";

export type Level = "ok" | "warn" | "critical";

export interface JobHealth {
  key: string;
  name: string;
  status:
    | "ok"
    | "stale"
    | "error"
    | "degraded"
    | "never-run"
    | "disabled"
    | "unregistered";
  lastRunAt: string | null;
  lastMessage: string | null;
  expectedIntervalMin: number;
  overdueBy: number | null; // minutes past the 2x-interval threshold
}

export interface ServiceHealth {
  name: string;
  url: string;
  up: boolean;
  latencyMs: number | null;
}

export interface DiskHealth {
  drive: string;
  usedPct: number;
  free: number;
  total: number;
  level: Level;
}

export interface HealthReport {
  verdict: "ok" | "degraded" | "down";
  checkedAt: string;
  jobs: JobHealth[];
  services: ServiceHealth[];
  disks: DiskHealth[];
  gpu: { name: string; util: number; temp: number } | null;
}

/**
 * Approximate the repeat interval of a standard 5-field cron expression, in
 * minutes. Heuristic covering the patterns this app actually uses:
 * star-slash steps, stars, and single values in the minute/hour fields.
 * Anything unrecognized falls back to daily so staleness detection stays
 * conservative rather than noisy.
 */
export function cronIntervalMinutes(expr: string): number {
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) return 24 * 60;
  const [min, hour, dom, month, dow] = fields;

  // Day-of-month or month restrictions (e.g. coc-games running only on days
  // 22-28) make the gap between runs weeks long and irregular — a simple
  // interval can't express it, so staleness detection doesn't apply.
  if (dom !== "*" || month !== "*") return -1;

  // */n in the minute field with wildcard hours => every n minutes
  const minStep = min.match(/^\*\/(\d+)$/);
  if (minStep && hour === "*") return parseInt(minStep[1], 10);

  // minute field "*" => every minute
  if (min === "*") return 1;

  // specific minute, stepped hours: m */h => every h hours
  const hourStep = hour.match(/^\*\/(\d+)$/);
  if (hourStep) return parseInt(hourStep[1], 10) * 60;

  // specific minute, wildcard hours => hourly
  if (hour === "*") return 60;

  // specific hour, restricted day-of-week => weekly
  if (dow !== "*") return 7 * 24 * 60;

  // specific minute+hour, every day => daily
  return 24 * 60;
}

async function jobHealth(): Promise<JobHealth[]> {
  await ensureWal();
  const jobs = await prisma.job.findMany({ orderBy: { key: "asc" } });
  const registered = new Set(listRegisteredJobs().map((r) => r.key));
  const now = Date.now();

  return jobs.map((j) => {
    const interval = cronIntervalMinutes(j.schedule);
    const lastRunAt = j.lastRunAt?.toISOString() ?? null;

    let status: JobHealth["status"];
    let overdueBy: number | null = null;

    // Rows left behind by renamed/removed jobs aren't health signal —
    // they can never run again, so staleness is meaningless for them.
    if (!registered.has(j.key)) {
      status = "unregistered";
    } else if (!j.enabled) {
      status = "disabled";
    } else if (!j.lastRunAt) {
      status = "never-run";
    } else if (j.lastStatus === "error") {
      status = "error";
    } else if (j.lastStatus === "degraded") {
      status = "degraded";
    } else if (interval > 0) {
      const sinceMin = (now - j.lastRunAt.getTime()) / 60000;
      if (sinceMin > 2 * interval) {
        status = "stale";
        overdueBy = Math.round(sinceMin - 2 * interval);
      } else {
        status = "ok";
      }
    } else {
      // Irregular schedule (day-restricted cron) — can't infer staleness.
      status = "ok";
    }

    return {
      key: j.key,
      name: j.name,
      status,
      lastRunAt,
      lastMessage: j.lastMessage,
      expectedIntervalMin: interval,
      overdueBy,
    };
  });
}

async function probe(name: string, url: string): Promise<ServiceHealth> {
  const start = Date.now();
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });
    return {
      name,
      url,
      up: res.status < 500,
      latencyMs: Date.now() - start,
    };
  } catch {
    return { name, url, up: false, latencyMs: null };
  }
}

function serviceTargets(): { name: string; url: string }[] {
  const immichBase = process.env.IMMICH_URL ?? "http://localhost:2283";
  return [
    {
      name: "enigma",
      url: process.env.ENIGMA_LAB_URL ?? "http://127.0.0.1:5340",
    },
    {
      name: "photo-ai",
      url: process.env.PHOTO_AI_URL ?? "http://localhost:8080",
    },
    // Immich's ping endpoint is unauthenticated by design.
    { name: "immich", url: `${immichBase}/api/server/ping` },
  ];
}

function diskLevel(usedPct: number): Level {
  if (usedPct >= 95) return "critical";
  if (usedPct >= 85) return "warn";
  return "ok";
}

export async function getHealth(): Promise<HealthReport> {
  const [jobs, sys, services] = await Promise.all([
    jobHealth(),
    getSystemInfo(),
    Promise.all(serviceTargets().map((t) => probe(t.name, t.url))),
  ]);

  const disks: DiskHealth[] = sys.disks.map((d) => ({
    drive: d.drive,
    usedPct: d.usedPct,
    free: d.free,
    total: d.total,
    level: diskLevel(d.usedPct),
  }));

  // Worst-of aggregation. "down" is reserved for states that threaten data
  // or pipelines outright: a critically full disk, or any enabled job in a
  // hard error state. Everything else imperfect is "degraded".
  let verdict: HealthReport["verdict"] = "ok";
  const degraded =
    jobs.some(
      (j) =>
        j.status === "stale" ||
        j.status === "never-run" ||
        j.status === "degraded"
    ) ||
    services.some((s) => !s.up) ||
    disks.some((d) => d.level === "warn");
  const down =
    disks.some((d) => d.level === "critical") ||
    jobs.some((j) => j.status === "error");

  if (down) verdict = "down";
  else if (degraded) verdict = "degraded";

  return {
    verdict,
    checkedAt: new Date().toISOString(),
    jobs,
    services,
    disks,
    gpu: sys.gpu
      ? { name: sys.gpu.name, util: sys.gpu.util, temp: sys.gpu.temp }
      : null,
  };
}
