"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { HealthReport, JobHealth } from "@/lib/health";

function fmtAgo(iso: string | null): string {
  if (!iso) return "never";
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const DOT: Record<string, string> = {
  ok: "bg-emerald-400",
  warn: "bg-amber-400",
  bad: "bg-red-400",
  mute: "bg-zinc-600",
};

function jobDot(j: JobHealth): keyof typeof DOT {
  if (j.status === "ok") return "ok";
  if (j.status === "stale" || j.status === "degraded") return "warn";
  if (j.status === "error") return "bad";
  return "mute"; // never-run, disabled, unregistered
}

export function HealthStrip() {
  const [data, setData] = useState<HealthReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let dead = false;
    async function poll() {
      try {
        const r = await fetch("/api/health");
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? `HTTP ${r.status}`);
        if (!dead) setData(d);
      } catch (e) {
        if (!dead) setError(e instanceof Error ? e.message : String(e));
      }
    }
    poll();
    const id = setInterval(poll, 60000);
    return () => {
      dead = true;
      clearInterval(id);
    };
  }, []);

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const activeJobs = data.jobs.filter(
    (j) => j.status !== "disabled" && j.status !== "unregistered"
  );
  const problemJobs = activeJobs.filter((j) => j.status !== "ok");
  const jobsWorst: keyof typeof DOT = problemJobs.some(
    (j) => j.status === "error"
  )
    ? "bad"
    : problemJobs.length > 0
      ? "warn"
      : "ok";

  const hotDisks = data.disks.filter((d) => d.usedPct >= 80);

  return (
    <div className="flex flex-col gap-2 text-sm">
      {/* Services + jobs rollup row */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {data.services.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5 text-xs">
            <span
              className={cn(
                "size-2 rounded-full",
                s.up ? DOT.ok : DOT.bad
              )}
            />
            <span className="text-muted-foreground">{s.name}</span>
          </span>
        ))}

        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1.5 text-xs hover:opacity-80"
          title="Toggle job detail"
        >
          <span className={cn("size-2 rounded-full", DOT[jobsWorst])} />
          <span className="text-muted-foreground">
            jobs: {activeJobs.length - problemJobs.length} ok
            {problemJobs.length > 0 && `, ${problemJobs.length} attention`}
          </span>
        </button>

        {data.gpu && (
          <span className="ml-auto text-xs tabular-nums text-muted-foreground">
            gpu {data.gpu.util}% · {data.gpu.temp}°C
          </span>
        )}
      </div>

      {/* Hot disks — only shown when pressure exists */}
      {hotDisks.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {hotDisks.map((d) => (
            <span
              key={d.drive}
              className={cn(
                "flex items-center gap-1.5 text-xs tabular-nums",
                d.level === "critical" ? "text-red-400" : "text-amber-400"
              )}
            >
              <span
                className={cn(
                  "size-2 rounded-full",
                  d.level === "critical" ? DOT.bad : DOT.warn
                )}
              />
              {d.drive} {d.usedPct}% full
            </span>
          ))}
        </div>
      )}

      {/* Expanded job detail */}
      {expanded && (
        <div className="flex flex-col gap-1 border-t border-border pt-2">
          {data.jobs.map((j) => (
            <div key={j.key} className="flex items-baseline gap-2 text-xs">
              <span
                className={cn(
                  "size-2 shrink-0 self-center rounded-full",
                  DOT[jobDot(j)]
                )}
              />
              <span className="w-32 shrink-0 truncate">{j.key}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {fmtAgo(j.lastRunAt)}
              </span>
              {j.status !== "ok" && j.lastMessage && (
                <span className="truncate text-muted-foreground" title={j.lastMessage}>
                  {j.lastMessage}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
