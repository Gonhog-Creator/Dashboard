import { scanMosaicProjects } from "@/lib/astro/mosaics";
import { getFitsScanPath } from "@/lib/settings";

async function scan() {
  const root = await getFitsScanPath();
  if (!root) {
    return Response.json(
      { error: "No FITS scan path configured" },
      { status: 400 }
    );
  }
  return Response.json(await scanMosaicProjects(root));
}

export async function GET() {
  return scan();
}

export async function POST() {
  return scan();
}
