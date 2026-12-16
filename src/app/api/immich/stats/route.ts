import { getImmichStats } from "@/lib/immich";

export const dynamic = "force-dynamic";

/** GET — Immich liveness + server statistics (when IMMICH_API_KEY is set). */
export async function GET() {
  return Response.json(await getImmichStats());
}
