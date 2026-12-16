"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HeartPulse } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FitnessWidgetData {
  latest: {
    date: string;
    restingHr: number | null;
    bodyBatteryHigh: number | null;
    sleepSeconds: number | null;
    sleepScore: number | null;
    steps: number | null;
    stressAvg: number | null;
  } | null;
  /** last 7 days of resting HR + steps, oldest first — drives the spark strip */
  week: { date: string; restingHr: number | null; steps: number | null }[];
}

function fmtSleep(sec: number | null): string {
  if (!sec) return "—";
  const h = sec / 3600;
  return `${h.toFixed(1)}h`;
}

function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="flex flex-col items-center min-w-0">
      <span
        className="text-base font-semibold tabular-nums leading-tight"
        style={{ color, textShadow: `0 0 12px ${color}33` }}
      >
        {value}
      </span>
      <span className="text-[10px] text-muted-foreground uppercase tracking-wide">
        {label}
      </span>
    </div>
  );
}

export function FitnessWidget({
  initialData,
}: {
  initialData: FitnessWidgetData | null;
}) {
  const [data, setData] = useState(initialData);

  useEffect(() => {
    if (data) return;
    fetch("/api/fitness/widget")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setData(d))
      .catch(() => {});
  }, [data]);

  if (!data?.latest) {
    return (
      <Link
        href="/fitness"
        className="flex h-full flex-col items-center justify-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
      >
        <HeartPulse className="size-5" />
        <span className="text-xs">Open Fitness →</span>
      </Link>
    );
  }

  const l = data.latest;
  const maxSteps = Math.max(1, ...data.week.map((d) => d.steps ?? 0));

  return (
    <Link href="/fitness" className="block h-full">
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="grid grid-cols-4 gap-1">
          <Stat
            label="RHR"
            value={l.restingHr != null ? `${l.restingHr}` : "—"}
            color="#fb7185"
          />
          <Stat
            label="Battery"
            value={l.bodyBatteryHigh != null ? `${l.bodyBatteryHigh}` : "—"}
            color="#34d399"
          />
          <Stat
            label="Sleep"
            value={
              l.sleepScore != null ? `${l.sleepScore}` : fmtSleep(l.sleepSeconds)
            }
            color="#818cf8"
          />
          <Stat
            label="Steps"
            value={l.steps != null ? l.steps.toLocaleString() : "—"}
            color="#38bdf8"
          />
        </div>

        {/* 7-day steps spark strip */}
        <div className="flex items-end gap-1 h-8">
          {data.week.map((d) => {
            const frac = (d.steps ?? 0) / maxSteps;
            return (
              <div
                key={d.date}
                className={cn("flex-1 rounded-sm min-h-0.5")}
                style={{
                  height: `${Math.max(6, frac * 100)}%`,
                  background: frac > 0.66 ? "#38bdf8" : frac > 0.33 ? "#38bdf899" : "#38bdf844",
                }}
                title={`${d.date}: ${(d.steps ?? 0).toLocaleString()} steps`}
              />
            );
          })}
        </div>
        <p className="text-[10px] text-muted-foreground">
          steps · last 7 days · tap for full dashboard
        </p>
      </div>
    </Link>
  );
}
