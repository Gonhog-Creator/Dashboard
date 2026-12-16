import { getHealth } from "@/lib/health";

export const dynamic = "force-dynamic";

/** GET — aggregated health verdict: jobs staleness, service probes, disks, GPU. */
export async function GET() {
  return Response.json(await getHealth());
}
