import os from "node:os";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { listRegisteredJobs } from "@/lib/jobs";

// Health/status endpoint for remote checks (curl, uptime monitors, bots).
// Guarded by AGENT_API_KEY when set; without it, loopback-only.

export async function GET(req: NextRequest) {
  const key = process.env.AGENT_API_KEY;
  if (key) {
    const given = req.headers.get("x-agent-key") ?? req.nextUrl.searchParams.get("key");
    if (given !== key) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }
  } else {
    const host = req.headers.get("host") ?? "";
    if (!host.startsWith("localhost") && !host.startsWith("127.0.0.1")) {
      return Response.json(
        { error: "loopback only — set AGENT_API_KEY to allow remote access" },
        { status: 403 }
      );
    }
  }

  let db = "ok";
  try {
    await prisma.$queryRawUnsafe("SELECT 1");
  } catch {
    db = "error";
  }

  return Response.json({
    ok: db === "ok",
    host: os.hostname(),
    uptimeSec: Math.floor(process.uptime()),
    db,
    jobs: listRegisteredJobs().map((j) => j.key),
  });
}
