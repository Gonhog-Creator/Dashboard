import cron from "node-cron";
import { prisma, ensureWal } from "@/lib/db";

export type JobHandler = () => Promise<string>;

/**
 * Throw from a handler when the run produced output but something was
 * partially wrong (e.g. some Plaid items failed, scan found nothing because
 * a drive was unreachable). Recorded as status "degraded" — visible in
 * health checks without being a hard error.
 */
export class DegradedError extends Error {}

/** Flatten an error's cause chain into one message — "fetch failed" alone is useless. */
function describeError(e: unknown): string {
  const parts: string[] = [];
  let cur: unknown = e;
  const seen = new Set<unknown>();
  while (cur instanceof Error && !seen.has(cur)) {
    seen.add(cur);
    parts.push(cur.message);
    cur = cur.cause;
  }
  return parts.length ? parts.join(" — caused by: ") : String(e);
}

interface JobDef {
  key: string;
  name: string;
  defaultSchedule: string;
  handler: JobHandler;
}

const registry = new Map<string, JobDef>();
const tasks = new Map<string, ReturnType<typeof cron.schedule>>();
const running = new Set<string>();
let started = false;

export function registerJob(def: JobDef) {
  registry.set(def.key, def);
}

export async function runJob(key: string): Promise<{ ok: boolean; message: string }> {
  const def = registry.get(key);
  if (!def) return { ok: false, message: `unknown job ${key}` };
  if (running.has(key))
    return { ok: false, message: `${key} is already running` };
  running.add(key);

  try {
    return await executeJob(key, def);
  } finally {
    running.delete(key);
  }
}

async function executeJob(
  key: string,
  def: JobDef
): Promise<{ ok: boolean; message: string }> {
  await ensureWal();
  const job = await prisma.job.upsert({
    where: { key },
    update: {},
    create: { key, name: def.name, schedule: def.defaultSchedule },
  });

  const run = await prisma.jobRun.create({
    data: { jobId: job.id, status: "running" },
  });

  try {
    const message = await def.handler();
    await prisma.$transaction([
      prisma.jobRun.update({
        where: { id: run.id },
        data: { status: "ok", message, finishedAt: new Date() },
      }),
      prisma.job.update({
        where: { id: job.id },
        data: { lastRunAt: new Date(), lastStatus: "ok", lastMessage: message },
      }),
    ]);
    return { ok: true, message };
  } catch (e) {
    const message = describeError(e);
    const status = e instanceof DegradedError ? "degraded" : "error";
    await prisma.$transaction([
      prisma.jobRun.update({
        where: { id: run.id },
        data: { status, message, finishedAt: new Date() },
      }),
      prisma.job.update({
        where: { id: job.id },
        data: { lastRunAt: new Date(), lastStatus: status, lastMessage: message },
      }),
    ]);
    return { ok: status === "degraded", message };
  }
}

export async function startScheduler() {
  if (started) return;
  started = true;
  await ensureWal();

  // Any run still marked "running" at boot is a zombie from a killed process.
  await prisma.jobRun.updateMany({
    where: { status: "running" },
    data: { status: "interrupted", finishedAt: new Date() },
  });

  for (const def of registry.values()) {
    const job = await prisma.job.upsert({
      where: { key: def.key },
      update: {},
      create: { key: def.key, name: def.name, schedule: def.defaultSchedule },
    });
    if (!job.enabled) continue;
    if (!cron.validate(job.schedule)) {
      console.error(`[jobs] invalid cron for ${def.key}: ${job.schedule}`);
      continue;
    }
    const t = cron.schedule(job.schedule, () => {
      runJob(def.key).then((r) =>
        console.log(`[jobs] ${def.key}: ${r.ok ? "ok" : "error"} — ${r.message}`)
      );
    });
    tasks.set(def.key, t);
    console.log(`[jobs] scheduled ${def.key} (${job.schedule})`);
  }
}

export function listRegisteredJobs() {
  return [...registry.values()].map((d) => ({
    key: d.key,
    name: d.name,
    defaultSchedule: d.defaultSchedule,
  }));
}
