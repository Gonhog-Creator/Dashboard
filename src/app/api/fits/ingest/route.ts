import { NextRequest } from "next/server";
import { ensureWal } from "@/lib/db";
import { persistFitsScan } from "@/lib/jobs/fitsScanJob";

/**
 * Ingestion endpoint for FITS library scans produced on ANOTHER machine
 * (e.g. the workstation that physically hosts F:\Astrophotography).
 * A script there runs scanFitsLibrary locally and POSTs the result here;
 * persistence goes through the same persistFitsScan path as the scheduled
 * fits-scan job. Authenticated by AGENT_API_KEY bearer token.
 */
export async function POST(req: NextRequest) {
  const key = process.env.AGENT_API_KEY;
  if (!key) {
    return Response.json({ error: "AGENT_API_KEY not configured" }, { status: 503 });
  }
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${key}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let result: Parameters<typeof persistFitsScan>[0];
  try {
    result = (await req.json()) as typeof result;
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }
  if (typeof result?.fileCount !== "number" || !Array.isArray(result?.targets)) {
    return Response.json(
      { error: "body must be a FitsScanResult ({ fileCount, targets, errors })" },
      { status: 400 }
    );
  }

  // Same safety as the local job: an empty scan means the path was
  // unreachable on the source machine — never wipe existing data.
  if (result.fileCount === 0) {
    return Response.json(
      { error: "scan reported 0 files — refused to persist (kept existing data)" },
      { status: 422 }
    );
  }

  await ensureWal();
  const message = await persistFitsScan(result);
  return Response.json({ ok: true, message }, { status: 201 });
}
