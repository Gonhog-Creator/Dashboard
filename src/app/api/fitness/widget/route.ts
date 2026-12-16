import { prisma } from "@/lib/db";

/** Compact fitness snapshot for the main-dashboard tile. */
export async function GET() {
  const days = await prisma.fitnessDay.findMany({
    orderBy: { date: "desc" },
    take: 7,
    select: {
      date: true,
      restingHr: true,
      bodyBatteryHigh: true,
      sleepSeconds: true,
      sleepScore: true,
      steps: true,
      stressAvg: true,
    },
  });

  const latest = days[0] ?? null;
  return Response.json({
    latest,
    week: days
      .slice()
      .reverse()
      .map((d) => ({ date: d.date, restingHr: d.restingHr, steps: d.steps })),
  });
}
