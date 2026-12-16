import { prisma, ensureWal } from "@/lib/db";
import { detectRecurring } from "@/lib/finance/recurring";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureWal();
  const streams = await prisma.finRecurringStream.findMany({
    where: { isActive: true },
    orderBy: { nextExpected: "asc" },
    include: { category: { select: { name: true, color: true } } },
  });
  return Response.json({ streams });
}

/** POST — re-run detection over all transactions. */
export async function POST() {
  const message = await detectRecurring();
  return Response.json({ ok: true, message });
}

/** DELETE — dismiss a stream (kept as a tombstone so re-detection skips it). */
export async function DELETE(req: Request) {
  await ensureWal();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return Response.json({ error: "missing id" }, { status: 400 });
  await prisma.finRecurringStream.update({
    where: { id },
    data: { isActive: false },
  });
  return Response.json({ ok: true });
}
