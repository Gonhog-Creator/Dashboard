"use client";

import { useEffect, useState } from "react";
import { Images, HardDrive, CircleAlert } from "lucide-react";
import type { ImmichStats } from "@/lib/immich";

function fmtBytes(bytes: number): string {
  if (bytes >= 1e12) return `${(bytes / 1e12).toFixed(1)}TB`;
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(0)}GB`;
  return `${(bytes / 1e6).toFixed(0)}MB`;
}

function fmtCount(n: number): string {
  return n.toLocaleString();
}

export function ImmichWidget() {
  const [data, setData] = useState<ImmichStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let dead = false;
    async function poll() {
      try {
        const r = await fetch("/api/immich/stats");
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? `HTTP ${r.status}`);
        if (!dead) setData(d);
      } catch (e) {
        if (!dead) setError(e instanceof Error ? e.message : String(e));
      }
    }
    poll();
    const id = setInterval(poll, 5 * 60 * 1000); // stats move slowly
    return () => {
      dead = true;
      clearInterval(id);
    };
  }, []);

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;

  if (!data.up) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <CircleAlert className="size-4 text-red-400" />
        Immich unreachable at {data.url}
      </div>
    );
  }

  if (!data.configured) {
    return (
      <div className="flex flex-col gap-1 text-sm">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-emerald-400" />
          <span className="text-muted-foreground">
            Immich up{data.version ? ` · v${data.version}` : ""}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Set IMMICH_API_KEY (admin key) in .env for library statistics.
        </p>
      </div>
    );
  }

  if (data.error) {
    return (
      <p className="text-sm text-destructive">Immich stats: {data.error}</p>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 text-sm">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="size-2 rounded-full bg-emerald-400" />
        up{data.version ? ` · v${data.version}` : ""}
      </div>

      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1.5">
          <Images className="size-3.5 text-muted-foreground" />
          <span className="tabular-nums font-medium">
            {fmtCount(data.photos ?? 0)}
          </span>
          <span className="text-xs text-muted-foreground">photos</span>
        </span>
        <span className="tabular-nums font-medium">
          {fmtCount(data.videos ?? 0)}
          <span className="ml-1 text-xs font-normal text-muted-foreground">
            videos
          </span>
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <HardDrive className="size-3.5" />
          <span className="tabular-nums">{fmtBytes(data.usageBytes ?? 0)}</span>
        </span>
      </div>

      {data.users && data.users.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-border pt-2">
          {data.users.slice(0, 4).map((u) => (
            <div
              key={u.name}
              className="flex items-baseline justify-between gap-2 text-xs"
            >
              <span className="truncate">{u.name}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {fmtCount(u.photos)} · {fmtBytes(u.usageBytes)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
