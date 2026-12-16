import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { prisma } from "@/lib/db";
import { registerJob, DegradedError } from "./scheduler";

const execFileP = promisify(execFile);

interface GarminDay {
  date: string;
  restingHr?: number | null;
  minHr?: number | null;
  maxHr?: number | null;
  stressAvg?: number | null;
  stressMax?: number | null;
  bodyBatteryHigh?: number | null;
  bodyBatteryLow?: number | null;
  sleepScore?: number | null;
  sleepSeconds?: number | null;
  deepSleepSeconds?: number | null;
  lightSleepSeconds?: number | null;
  remSleepSeconds?: number | null;
  awakeSleepSeconds?: number | null;
  sleepStart?: string | null;
  sleepEnd?: string | null;
  steps?: number | null;
  calories?: number | null;
  intensityMinutes?: number | null;
}

interface GarminActivity {
  garminId: string;
  name: string;
  type: string;
  startTime?: string | null;
  durationSec?: number | null;
  distanceM?: number | null;
  avgHr?: number | null;
  maxHr?: number | null;
  calories?: number | null;
  elevationM?: number | null;
  avgSpeed?: number | null;
}

interface SyncOutput {
  days: GarminDay[];
  activities: GarminActivity[];
  errors: string[];
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function int(v: unknown): number | null {
  const n = num(v);
  return n === null ? null : Math.round(n);
}

/**
 * Runs the python-garminconnect bridge and upserts what it returns.
 * The script prints exactly one JSON document on stdout; stderr carries
 * diagnostics and is captured into the job message on failure.
 */
export async function syncGarmin(days = 3, actLimit = 20): Promise<string> {
  const script = path.resolve("scripts/garmin-sync.py");
  let stdout: string;
  try {
    const res = await execFileP(
      "py",
      [script, "--days", String(days), "--activities", String(actLimit)],
      { maxBuffer: 16 * 1024 * 1024, timeout: 180_000 }
    );
    stdout = res.stdout;
  } catch (e) {
    const err = e as { stderr?: string; message?: string };
    const detail = (err.stderr ?? err.message ?? "unknown").trim().slice(0, 400);
    throw new Error(`garmin-sync.py failed: ${detail}`);
  }

  let out: SyncOutput;
  try {
    out = JSON.parse(stdout);
  } catch {
    throw new Error(`garmin-sync.py produced no JSON: ${stdout.slice(0, 200)}`);
  }

  let dayCount = 0;
  for (const d of out.days ?? []) {
    if (!d.date) continue;
    const row = {
      restingHr: int(d.restingHr),
      minHr: int(d.minHr),
      maxHr: int(d.maxHr),
      stressAvg: int(d.stressAvg),
      stressMax: int(d.stressMax),
      bodyBatteryHigh: int(d.bodyBatteryHigh),
      bodyBatteryLow: int(d.bodyBatteryLow),
      sleepScore: int(d.sleepScore),
      sleepSeconds: int(d.sleepSeconds),
      deepSleepSeconds: int(d.deepSleepSeconds),
      lightSleepSeconds: int(d.lightSleepSeconds),
      remSleepSeconds: int(d.remSleepSeconds),
      awakeSleepSeconds: int(d.awakeSleepSeconds),
      sleepStart: d.sleepStart ?? null,
      sleepEnd: d.sleepEnd ?? null,
      steps: int(d.steps),
      calories: num(d.calories),
      intensityMinutes: int(d.intensityMinutes),
      syncedAt: new Date(),
    };
    await prisma.fitnessDay.upsert({
      where: { date: d.date },
      create: { date: d.date, ...row },
      update: row,
    });
    dayCount++;
  }

  let actCount = 0;
  for (const a of out.activities ?? []) {
    if (!a.garminId) continue;
    const row = {
      name: a.name || "Activity",
      type: a.type || "other",
      startTime: a.startTime ?? null,
      durationSec: num(a.durationSec),
      distanceM: num(a.distanceM),
      avgHr: int(a.avgHr),
      maxHr: int(a.maxHr),
      calories: num(a.calories),
      elevationM: num(a.elevationM),
      avgSpeed: num(a.avgSpeed),
      syncedAt: new Date(),
    };
    await prisma.fitnessActivity.upsert({
      where: { garminId: a.garminId },
      create: { garminId: a.garminId, ...row },
      update: row,
    });
    actCount++;
  }

  const errNote = out.errors?.length ? ` (${out.errors.length} partial errors)` : "";
  return `${dayCount} days, ${actCount} activities synced${errNote}`;
}

registerJob({
  key: "garmin-sync",
  name: "Sync Garmin health + activities",
  defaultSchedule: "23 */4 * * *", // every 4h, off the hour
  handler: async () => {
    const result = await syncGarmin();
    if (/partial errors/.test(result)) throw new DegradedError(result);
    return result;
  },
});
