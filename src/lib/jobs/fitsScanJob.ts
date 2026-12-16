import { prisma } from "@/lib/db";
import { scanFitsLibrary } from "@/lib/astro/fits";
import { getFitsScanPath } from "@/lib/settings";
import { bustNeedsUpdate } from "@/lib/astro/needsUpdate";
import { registerJob, DegradedError } from "./scheduler";

export async function runFitsScan(): Promise<string> {
  // Remote mode: the FITS library lives on another machine (e.g. the main
  // PC). Trigger its fits-scan-push --listen agent over the tailnet; it
  // scans locally and pushes the result back via /api/fits/ingest.
  const remote = process.env.FITS_SCAN_REMOTE_URL;
  if (remote) {
    const key = process.env.AGENT_API_KEY;
    const res = await fetch(`${remote.replace(/\/$/, "")}/run`, {
      method: "POST",
      headers: key ? { authorization: `Bearer ${key}` } : {},
      signal: AbortSignal.timeout(180_000),
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`remote scan failed: ${res.status} ${text.slice(0, 200)}`);
    }
    return `remote scan: ${text.slice(0, 200)}`;
  }

  const root = await getFitsScanPath();
  if (!root) return "skipped: no FITS scan path configured";

  const result = await scanFitsLibrary(root);

  // Safety: a scan that finds nothing almost always means the drive/path was
  // unreachable — never wipe existing data on an empty result.
  if (result.fileCount === 0) {
    const detail = result.errors.length ? ` — ${result.errors[0]}` : "";
    throw new DegradedError(
      `found 0 light frames under ${root}; kept existing data${detail}`
    );
  }

  return persistFitsScan(result);
}

/**
 * Persists a completed library scan into AstroTarget + AstroSession.
 * Shared by the scheduled job and the /api/fits/ingest endpoint (which accepts
 * scan results produced on another machine).
 */
export async function persistFitsScan(
  result: Awaited<ReturnType<typeof scanFitsLibrary>>
): Promise<string> {
  // Persist results into AstroTarget + AstroSession
  for (const t of result.targets) {
    const detail = {
      totalFrames: t.frames,
      totalSeconds: t.totalSeconds,
      totalBytes: t.totalBytes,
      lastImagedAt: t.lastImagedAt ? new Date(t.lastImagedAt) : null,
      aliases: JSON.stringify(t.aliases),
      filters: JSON.stringify(t.filters),
      panels: JSON.stringify(t.panels),
      finals: JSON.stringify(t.finals),
    };
    const target = await prisma.astroTarget.upsert({
      where: { name: t.object },
      update: detail,
      create: { name: t.object, ...detail },
    });

    // Replace session rows for this target (idempotent rescan)
    await prisma.astroSession.deleteMany({ where: { targetId: target.id } });
    await prisma.astroSession.createMany({
      data: t.sessions.map((s) => ({
        targetId: target.id,
        date: s.date,
        frames: s.frames,
        seconds: s.seconds,
        bytes: s.bytes,
        path: s.path,
      })),
    });
  }

  // Remove targets that no longer appear on disk
  const seen = new Set(result.targets.map((t) => t.object));
  await prisma.astroTarget.deleteMany({
    where: { name: { notIn: [...seen] } },
  });

  const errNote = result.errors.length
    ? `, ${result.errors.length} unreadable dir(s)`
    : "";
  bustNeedsUpdate();
  return `${result.fileCount} light frames, ${result.targets.length} targets${errNote}`;
}

registerJob({
  key: "fits-scan",
  name: "Scan FITS library",
  defaultSchedule: "0 * * * *",
  handler: runFitsScan,
});
