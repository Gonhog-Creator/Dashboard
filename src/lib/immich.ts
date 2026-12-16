/**
 * Read-only Immich client. Liveness needs no auth; statistics require an
 * admin API key (IMMICH_API_KEY) because usage data is server-wide.
 * API reference: /api/server/ping, /api/server/version, /api/server/statistics.
 */

export interface ImmichStats {
  configured: boolean;
  up: boolean;
  url: string;
  version: string | null;
  photos: number | null;
  videos: number | null;
  usageBytes: number | null;
  /** Top users by usage, descending. Null when no API key is configured. */
  users:
    | { name: string; photos: number; videos: number; usageBytes: number }[]
    | null;
  error: string | null;
  fetchedAt: string;
}

interface ServerStatistics {
  photos: number;
  videos: number;
  usage: number;
  usageByUser: {
    userName: string;
    photos: number;
    videos: number;
    usage: number;
  }[];
}

function base(): string {
  return (process.env.IMMICH_URL ?? "http://localhost:2283").replace(/\/$/, "");
}

export function immichConfigured(): boolean {
  return Boolean(process.env.IMMICH_API_KEY);
}

async function timedFetch(url: string, headers?: Record<string, string>) {
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(3000),
    headers,
  });
  return res;
}

export async function getImmichStats(): Promise<ImmichStats> {
  const url = base();
  const out: ImmichStats = {
    configured: immichConfigured(),
    up: false,
    url,
    version: null,
    photos: null,
    videos: null,
    usageBytes: null,
    users: null,
    error: null,
    fetchedAt: new Date().toISOString(),
  };

  // Liveness: ping is unauthenticated by design.
  try {
    const ping = await timedFetch(`${url}/api/server/ping`);
    out.up = ping.ok;
  } catch {
    out.error = "unreachable";
    return out;
  }
  if (!out.up) {
    out.error = "ping failed";
    return out;
  }

  // Version is nice-to-have and also unauthenticated.
  try {
    const ver = await timedFetch(`${url}/api/server/version`);
    if (ver.ok) {
      const v = (await ver.json()) as { major: number; minor: number; patch: number };
      out.version = `${v.major}.${v.minor}.${v.patch}`;
    }
  } catch {
    // non-fatal
  }

  if (!out.configured) return out;

  try {
    const res = await timedFetch(`${url}/api/server/statistics`, {
      "x-api-key": process.env.IMMICH_API_KEY!,
    });
    if (!res.ok) {
      out.error = `statistics ${res.status}`;
      return out;
    }
    const stats = (await res.json()) as ServerStatistics;
    out.photos = stats.photos;
    out.videos = stats.videos;
    out.usageBytes = stats.usage;
    out.users = stats.usageByUser
      .map((u) => ({
        name: u.userName,
        photos: u.photos,
        videos: u.videos,
        usageBytes: u.usage,
      }))
      .sort((a, b) => b.usageBytes - a.usageBytes);
  } catch (e) {
    out.error = e instanceof Error ? e.message : String(e);
  }
  return out;
}
