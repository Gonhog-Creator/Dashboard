import { prisma, ensureWal } from "@/lib/db";
import { normalizeForGroup } from "./dedupe";
import { excludeHidden } from "./exclusions";

/** Port of BudgetTool recurring_detection.py — groups by normalized description,
 *  detects frequency from average interval, marks txs + upserts FinRecurringStream.
 *
 *  Tightened against false positives (e.g. gas stations): a stream must have
 *  enough occurrences, most intervals must fall inside the frequency band,
 *  and amounts must be reasonably consistent — true recurring bills/subscriptions
 *  are regular in both timing and amount, fuel/groceries are not. */

const DAY = 24 * 60 * 60 * 1000;

/** Inclusive day bands per frequency. */
const BANDS: Record<string, [number, number]> = {
  weekly: [5, 10],
  biweekly: [11, 18],
  monthly: [25, 35],
  quarterly: [80, 100],
  yearly: [340, 390],
};

function detectFrequency(dates: Date[]): string | null {
  if (dates.length < 2) return null;
  const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime());
  const intervals: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    intervals.push(Math.round((sorted[i].getTime() - sorted[i - 1].getTime()) / DAY));
  }
  const avg = intervals.reduce((s, n) => s + n, 0) / intervals.length;

  let freq: string | null = null;
  for (const [f, [lo, hi]] of Object.entries(BANDS)) {
    if (avg >= lo && avg <= hi) {
      freq = f;
      break;
    }
  }
  if (!freq) return null;

  // Yearly streams can only produce ~2 occurrences in a short history window;
  // everything else needs at least 3 to be credible.
  if (freq !== "yearly" && dates.length < 3) return null;

  // Regularity: most intervals must actually land in the band — an average
  // of 30 means nothing if the real gaps are 3, 14, 55, 48.
  const [lo, hi] = BANDS[freq];
  const inBand = intervals.filter((n) => n >= lo && n <= hi).length;
  if (inBand / intervals.length < 0.6) return null;

  return freq;
}

export async function detectRecurring(): Promise<string> {
  await ensureWal();
  const txs = await prisma.finTransaction.findMany({
    where: excludeHidden({ status: "posted" }),
    orderBy: { date: "asc" },
    select: {
      id: true,
      description: true,
      merchantName: true,
      amount: true,
      date: true,
      categoryId: true,
    },
  });

  const groups = new Map<string, typeof txs>();
  for (const tx of txs) {
    const key = normalizeForGroup(tx.merchantName ?? tx.description);
    if (!key) continue;
    const g = groups.get(key) ?? [];
    g.push(tx);
    groups.set(key, g);
  }

  // Streams the user dismissed stay as tombstones (isActive=false) so
  // re-detection doesn't resurrect them.
  const dismissed = await prisma.finRecurringStream.findMany({
    where: { isActive: false },
    select: { description: true },
  });
  const dismissedKeys = new Set(dismissed.map((d) => d.description));

  // Reset flags, then re-mark. Active streams are rebuilt; tombstones kept.
  await prisma.finTransaction.updateMany({ data: { isRecurring: false } });
  await prisma.finRecurringStream.deleteMany({ where: { isActive: true } });

  let streams = 0;
  for (const [key, group] of groups) {
    if (dismissedKeys.has(key)) continue;
    const freq = detectFrequency(group.map((t) => t.date));
    if (!freq) continue;

    const amounts = group.map((t) => Math.abs(t.amount));
    const avgAmount = amounts.reduce((s, n) => s + n, 0) / amounts.length;
    const variance =
      amounts.reduce((s, n) => s + Math.abs(n - avgAmount), 0) / amounts.length;
    const relVariance = avgAmount > 0 ? variance / avgAmount : 0;

    // Amount consistency guard: real recurring bills are fixed or near-fixed.
    // Utilities get some slack (seasonal), but gas/groceries/restaurants swing
    // wildly and fail here even when their timing happens to look regular.
    if (relVariance > 0.35) continue;

    await prisma.finTransaction.updateMany({
      where: { id: { in: group.map((t) => t.id) } },
      data: { isRecurring: true },
    });

    const last = group[group.length - 1];
    const intervalDays =
      { weekly: 7, biweekly: 14, monthly: 30, quarterly: 91, yearly: 365 }[freq] ?? 30;

    await prisma.finRecurringStream.create({
      data: {
        description: key,
        displayName: last.merchantName ?? last.description,
        amount: relVariance < 0.1 ? avgAmount : null, // null = varies
        frequency: freq,
        lastSeen: last.date,
        nextExpected: new Date(last.date.getTime() + intervalDays * DAY),
        categoryId: last.categoryId,
      },
    });
    streams++;
  }
  return `detected ${streams} recurring streams`;
}
