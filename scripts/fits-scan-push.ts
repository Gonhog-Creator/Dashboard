/**
 * Scan the local FITS library and push the result to the dashboard server.
 *
 * Run this on the machine that physically hosts the astro data (e.g. the main
 * PC with F:\Astrophotography):
 *
 *   set AGENT_API_KEY=<same value as server .env>
 *   set DASH_URL=https://desktop-jb83gm2.tail7dfe0e.ts.net   (optional override)
 *   npx tsx scripts/fits-scan-push.ts [scan-root]
 *
 * The scan root defaults to FITS_SCAN_PATH or F:\Astrophotography.
 * Refuses to push an empty scan (path unreachable would wipe the server data).
 * Safe to schedule hourly via Task Scheduler, matching the old local cron.
 */
import { scanFitsLibrary } from "../src/lib/astro/fits";

const root =
  process.argv[2] ?? process.env.FITS_SCAN_PATH ?? "F:\\Astrophotography";
const baseUrl = (process.env.DASH_URL ?? "http://localhost:3000").replace(/\/$/, "");
const key = process.env.AGENT_API_KEY;

if (!key) {
  console.error("AGENT_API_KEY env var is required (must match the server .env).");
  process.exit(1);
}

console.log(`Scanning ${root} ...`);
const result = await scanFitsLibrary(root);
console.log(`Found ${result.fileCount} files, ${result.targets.length} targets.`);

if (result.fileCount === 0) {
  console.error("Empty scan — refusing to push (would clear server data).");
  for (const e of result.errors) console.error(`  ${e}`);
  process.exit(1);
}

const res = await fetch(`${baseUrl}/api/fits/ingest`, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    authorization: `Bearer ${key}`,
  },
  body: JSON.stringify(result),
});

const text = await res.text();
console.log(`Push → ${res.status}: ${text.slice(0, 300)}`);
process.exit(res.ok ? 0 : 1);
