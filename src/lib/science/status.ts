import { FACILITIES } from "./facilities";
import { cached } from "@/lib/cache";

export type FacilityStatus = "online" | "offline" | "unknown";

/** HEAD (then GET fallback) each facility site; cached 10 min. */
async function checkAll(): Promise<Record<string, FacilityStatus>> {
  // Concurrency-limit probes. Fanning out 30+ simultaneous HTTPS connections can
  // saturate the local network stack/router and make otherwise healthy sites
  // time out, which incorrectly marks nearly every facility offline.
  const entries: (readonly [string, FacilityStatus])[] = [];
  const concurrency = 4;
  let next = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < FACILITIES.length) {
        const index = next++;
        const f = FACILITIES[index];
        entries[index] = [f.id, await probe(f.url)] as const;
      }
    })
  );
  return Object.fromEntries(entries);
}

async function probe(url: string): Promise<FacilityStatus> {
  for (const method of ["HEAD", "GET"] as const) {
    try {
      const res = await fetch(url, {
        method,
        signal: AbortSignal.timeout(6_000),
        redirect: "follow",
        headers: { "User-Agent": "Mozilla/5.0 (status probe)" },
      });
      // Any HTTP response means the site is reachable.
      if (res.status < 500) return "online";
    } catch {
      // try next method
    }
  }
  return "offline";
}

export function getFacilityStatuses(): Promise<Record<string, FacilityStatus>> {
  return cached("science:status", 10 * 60_000, checkAll);
}
