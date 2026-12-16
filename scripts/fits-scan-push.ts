/**
 * Scan the local FITS library and push the result to the dashboard server.
 *
 * One-shot mode (manual or scheduled):
 *
 *   set AGENT_API_KEY=<same value as server .env>
 *   set DASH_URL=https://desktop-jb83gm2.tail7dfe0e.ts.net
 *   npx tsx scripts/fits-scan-push.ts [scan-root]
 *
 * Listener mode (dashboard-triggered scans):
 *
 *   npx tsx scripts/fits-scan-push.ts --listen [port]   (default 5741)
 *
 *   Runs a small HTTP server; POST /run with the same bearer key performs a
 *   scan+push on demand — this is what the dashboard's fits-scan job calls
 *   when FITS_SCAN_REMOTE_URL is set on the server. Bind to the machine's
 *   Tailscale IP or 0.0.0.0 and open a firewall rule for the port.
 *
 * The scan root defaults to FITS_SCAN_PATH or F:\Astrophotography.
 * An empty scan is never pushed (a missing drive would wipe server data).
 */
import { createServer } from "node:http";
import { scanFitsLibrary } from "../src/lib/astro/fits";

const args = process.argv.slice(2);
const listenIdx = args.indexOf("--listen");
const listenMode = listenIdx >= 0;
const listenPort = Number(
  args[listenIdx + 1] ?? process.env.FITS_LISTEN_PORT ?? 5741
);
const root =
  args.find((a, i) => !a.startsWith("--") && i !== listenIdx + 1) ??
  process.env.FITS_SCAN_PATH ??
  "F:\\Astrophotography";
const baseUrl = (process.env.DASH_URL ?? "http://localhost:3000").replace(/\/$/, "");
const key = process.env.AGENT_API_KEY;

if (!key) {
  console.error("AGENT_API_KEY env var is required (must match the server .env).");
  process.exit(1);
}

async function scanAndPush(): Promise<{ ok: boolean; detail: string }> {
  console.log(`Scanning ${root} ...`);
  const result = await scanFitsLibrary(root);
  console.log(`Found ${result.fileCount} files, ${result.targets.length} targets.`);

  if (result.fileCount === 0) {
    const errs = result.errors.join("; ").slice(0, 200);
    return {
      ok: false,
      detail: `empty scan — not pushing (would clear server data). ${errs}`,
    };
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
  return { ok: res.ok, detail: `push ${res.status}: ${text.slice(0, 250)}` };
}

if (listenMode) {
  const bearer = `Bearer ${key}`;
  const server = createServer((req, res) => {
    if (
      req.method !== "POST" ||
      req.url !== "/run" ||
      req.headers.authorization !== bearer
    ) {
      res.writeHead(401, { "content-type": "text/plain" }).end("unauthorized");
      return;
    }
    scanAndPush()
      .then((r) => {
        console.log(`run -> ${r.ok ? "ok" : "failed"}: ${r.detail}`);
        res
          .writeHead(r.ok ? 200 : 500, { "content-type": "application/json" })
          .end(JSON.stringify(r));
      })
      .catch((e) => {
        res
          .writeHead(500, { "content-type": "application/json" })
          .end(JSON.stringify({ ok: false, detail: String(e).slice(0, 250) }));
      });
  });
  server.listen(listenPort, () =>
    console.log(`fits-scan listener on :${listenPort} — POST /run to trigger`)
  );
} else {
  // No top-level await — tsx emits CJS when the package lacks type:module.
  scanAndPush().then((r) => {
    console.log(`${r.ok ? "OK" : "FAILED"} — ${r.detail}`);
    process.exit(r.ok ? 0 : 1);
  });
}
