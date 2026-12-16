import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** GET — fitness overview: recent daily metrics + recent activities. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const days = Math.min(Number(url.searchParams.get("days")) || 30, 365);

  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceStr = since.toISOString().slice(0, 10);

  const [rows, activities] = await Promise.all([
    prisma.fitnessDay.findMany({
      where: { date: { gte: sinceStr } },
      orderBy: { date: "asc" },
    }),
    prisma.fitnessActivity.findMany({
      orderBy: { startTime: "desc" },
      take: 50,
    }),
  ]);

  const latest = rows.length ? rows[rows.length - 1] : null;
  return Response.json({ days: rows, activities, latest });
}
