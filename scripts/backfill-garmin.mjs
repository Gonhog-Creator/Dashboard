/**
 * One-off/CLI Garmin backfill that bypasses the web auth wall.
 * Runs the python bridge for N days and upserts into the same tables the
 * garmin-sync job uses. Safe to re-run — upserts are idempotent.
 *
 * Usage: node scripts/backfill-garmin.mjs [days=30] [activities=50]
 */
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const days = Number(process.argv[2]) || 30;
const actLimit = Number(process.argv[3]) || 50;

const prisma = new PrismaClient();

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const int = (v) => (num(v) === null ? null : Math.round(num(v)));

const out = execFileSync(
  "py",
  ["scripts/garmin-sync.py", "--days", String(days), "--activities", String(actLimit)],
  { maxBuffer: 32 * 1024 * 1024, encoding: "utf8" }
);
const data = JSON.parse(out);

let dayCount = 0;
for (const d of data.days ?? []) {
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
for (const a of data.activities ?? []) {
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

console.log(`done: ${dayCount} days, ${actCount} activities; partial errors: ${data.errors?.length ?? 0}`);
if (data.errors?.length) console.log(data.errors.slice(0, 5));
await prisma.$disconnect();
