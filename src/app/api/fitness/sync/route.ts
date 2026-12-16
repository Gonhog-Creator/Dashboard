import { syncGarmin } from "@/lib/jobs/garminSyncJob";

export const dynamic = "force-dynamic";

/** POST — manual sync trigger. Optional ?days=N for a deeper backfill. */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const days = Math.min(Number(url.searchParams.get("days")) || 3, 90);
  try {
    const message = await syncGarmin(days);
    return Response.json({ ok: true, message });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "sync failed";
    return Response.json({ ok: false, message: msg }, { status: 500 });
  }
}
