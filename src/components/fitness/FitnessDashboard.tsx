"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, HeartPulse, RefreshCw } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface FitnessDayRow {
  date: string;
  restingHr: number | null;
  minHr: number | null;
  maxHr: number | null;
  stressAvg: number | null;
  stressMax: number | null;
  bodyBatteryHigh: number | null;
  bodyBatteryLow: number | null;
  sleepScore: number | null;
  sleepSeconds: number | null;
  deepSleepSeconds: number | null;
  remSleepSeconds: number | null;
  lightSleepSeconds: number | null;
  awakeSleepSeconds: number | null;
  steps: number | null;
  calories: number | null;
  intensityMinutes: number | null;
}

interface FitnessActivityRow {
  id: string;
  garminId: string;
  name: string;
  type: string;
  startTime: string | null;
  durationSec: number | null;
  distanceM: number | null;
  avgHr: number | null;
  maxHr: number | null;
  calories: number | null;
  elevationM: number | null;
}

interface FitnessData {
  days: FitnessDayRow[];
  activities: FitnessActivityRow[];
  latest: FitnessDayRow | null;
}

function fmtDuration(sec: number | null): string {
  if (!sec) return "—";
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

function fmtDist(m: number | null): string {
  if (!m) return "—";
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}

function fmtDate(d: string): string {
  return new Date(`${d}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

/* ------------------------------------------------------------------ */
/*  Cockpit gauge — semicircular speedometer arc with tick marks       */
/* ------------------------------------------------------------------ */

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(cx: number, cy: number, r: number, fromDeg: number, toDeg: number) {
  const s = polar(cx, cy, r, fromDeg);
  const e = polar(cx, cy, r, toDeg);
  const large = toDeg - fromDeg > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

function Gauge({
  label,
  value,
  display,
  min = 0,
  max = 100,
  color,
  sub,
}: {
  label: string;
  value: number | null;
  display?: string;
  min?: number;
  max?: number;
  color: string;
  sub?: string;
}) {
  const cx = 80;
  const cy = 78;
  const r = 62;
  const start = -120; // degrees, sweep leaves a gap at the bottom like a speedo
  const end = 120;

  const frac =
    value == null ? 0 : Math.min(1, Math.max(0, (value - min) / (max - min)));
  const valueEnd = start + frac * (end - start);

  // tick marks every 30 degrees across the sweep
  const ticks = [];
  for (let d = start; d <= end; d += 30) {
    const p1 = polar(cx, cy, r - 6, d);
    const p2 = polar(cx, cy, r - 12, d);
    ticks.push(
      <line
        key={d}
        x1={p1.x}
        y1={p1.y}
        x2={p2.x}
        y2={p2.y}
        stroke="currentColor"
        strokeOpacity={0.25}
        strokeWidth={1.5}
      />
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4 flex flex-col items-center">
      <svg viewBox="0 0 160 110" className="w-full max-w-44 text-muted-foreground">
        {/* track */}
        <path
          d={arcPath(cx, cy, r, start, end)}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.15}
          strokeWidth={9}
          strokeLinecap="round"
        />
        {/* value arc */}
        {value != null && frac > 0 && (
          <path
            d={arcPath(cx, cy, r, start, valueEnd)}
            fill="none"
            stroke={color}
            strokeWidth={9}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 6px ${color}66)` }}
          />
        )}
        {ticks}
        {/* digital readout */}
        <text
          x={cx}
          y={cy + 2}
          textAnchor="middle"
          className="fill-foreground"
          fontSize={26}
          fontWeight={650}
          fontFamily="inherit"
        >
          {value == null ? "—" : (display ?? String(value))}
        </text>
        {sub && (
          <text
            x={cx}
            y={cy + 20}
            textAnchor="middle"
            className="fill-muted-foreground"
            fontSize={10}
          >
            {sub}
          </text>
        )}
      </svg>
      <div className="text-xs text-muted-foreground tracking-wide uppercase mt-1">
        {label}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Digital readout tile (steps etc — the car-dash odometer look)      */
/* ------------------------------------------------------------------ */

function Readout({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 flex flex-col items-center justify-center min-h-40">
      <div
        className="text-4xl font-semibold tracking-tight tabular-nums"
        style={{ color, textShadow: `0 0 18px ${color}44` }}
      >
        {value}
      </div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
      <div className="text-xs text-muted-foreground tracking-wide uppercase mt-3">
        {label}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ChartCard({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-border bg-card p-4", className)}>
      <div className="text-xs text-muted-foreground uppercase tracking-wide mb-3">
        {title}
      </div>
      <div className="h-56">{children}</div>
    </div>
  );
}

const tooltipStyle = {
  contentStyle: {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    fontSize: 12,
  },
  labelStyle: { color: "var(--muted-foreground)" },
};

const axisProps = {
  tick: { fontSize: 10 },
  stroke: "var(--muted-foreground)",
} as const;

export function FitnessDashboard() {
  const [data, setData] = useState<FitnessData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/fitness?days=30");
      if (!res.ok) throw new Error();
      setData(await res.json());
      setError(null);
    } catch {
      setError("failed to load fitness data");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function syncNow() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await fetch("/api/fitness/sync", { method: "POST" });
      const d = await res.json();
      setSyncMsg(d.message ?? (res.ok ? "synced" : "sync failed"));
      await load();
    } catch {
      setSyncMsg("sync failed");
    } finally {
      setSyncing(false);
    }
  }

  if (error) {
    return <div className="p-6 text-sm text-muted-foreground">{error}</div>;
  }
  if (!data) {
    return <div className="p-6 text-sm text-muted-foreground">loading…</div>;
  }

  const { days, activities, latest } = data;
  const empty = days.length === 0 && activities.length === 0;

  const chartDays = days.map((d) => ({
    ...d,
    label: fmtDate(d.date),
    sleepH: d.sleepSeconds ? +(d.sleepSeconds / 3600).toFixed(1) : null,
    deepH: d.deepSleepSeconds ? +(d.deepSleepSeconds / 3600).toFixed(2) : 0,
    remH: d.remSleepSeconds ? +(d.remSleepSeconds / 3600).toFixed(2) : 0,
    lightH: d.lightSleepSeconds ? +(d.lightSleepSeconds / 3600).toFixed(2) : 0,
  }));

  return (
    <div className="p-6 w-full flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold tracking-tight flex items-center gap-2">
          <HeartPulse className="size-5 text-rose-400" />
          Fitness
        </h1>
        <div className="flex items-center gap-3">
          {syncMsg && (
            <span className="text-xs text-muted-foreground">{syncMsg}</span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={syncNow}
            disabled={syncing}
          >
            <RefreshCw className={cn("size-3.5", syncing && "animate-spin")} />
            {syncing ? "Syncing" : "Sync now"}
          </Button>
        </div>
      </div>

      {empty ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          <p>No Garmin data yet.</p>
          <p className="mt-2">
            Run <code className="text-foreground">py scripts/garmin-sync.py --login</code>{" "}
            once to authenticate, then hit Sync now.
          </p>
        </div>
      ) : (
        <>
          {/* cockpit gauge cluster */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <Gauge
              label="Body Battery"
              value={latest?.bodyBatteryHigh ?? null}
              color="#34d399"
              sub={
                latest?.bodyBatteryLow != null
                  ? `low ${latest.bodyBatteryLow}`
                  : undefined
              }
            />
            <Gauge
              label="Sleep Score"
              value={latest?.sleepScore ?? null}
              color="#818cf8"
              sub={latest?.sleepSeconds ? fmtDuration(latest.sleepSeconds) : undefined}
            />
            <Gauge
              label="Resting HR"
              value={latest?.restingHr ?? null}
              min={30}
              max={100}
              color="#fb7185"
              sub="bpm"
            />
            <Gauge
              label="Stress"
              value={latest?.stressAvg ?? null}
              color="#fbbf24"
              sub={
                latest?.stressMax != null ? `max ${latest.stressMax}` : undefined
              }
            />
            <Readout
              label="Steps"
              value={latest?.steps != null ? latest.steps.toLocaleString() : "—"}
              sub="today"
              color="#38bdf8"
            />
            <Readout
              label="Intensity"
              value={
                latest?.intensityMinutes != null
                  ? `${latest.intensityMinutes}`
                  : "—"
              }
              sub="minutes"
              color="#fb923c"
            />
          </div>

          {/* bar charts — full width grid */}
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
            <ChartCard title="Steps — daily">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartDays}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" />
                  <YAxis {...axisProps} width={40} tickFormatter={(v: number) => v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)} />
                  <Tooltip {...tooltipStyle} />
                  <Bar dataKey="steps" name="steps" fill="#38bdf8" radius={[4, 4, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Sleep composition — hours">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartDays}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" />
                  <YAxis {...axisProps} width={32} domain={[0, 12]} />
                  <Tooltip {...tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="deepH" name="deep" stackId="s" fill="#6366f1" radius={[0, 0, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="remH" name="rem" stackId="s" fill="#a78bfa" maxBarSize={22} />
                  <Bar dataKey="lightH" name="light" stackId="s" fill="#818cf8" radius={[4, 4, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Stress — daily average">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartDays}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" />
                  <YAxis {...axisProps} width={32} domain={[0, 100]} />
                  <Tooltip {...tooltipStyle} />
                  <Bar dataKey="stressAvg" name="avg stress" fill="#fbbf24" radius={[4, 4, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          {/* wide trend charts */}
          <div className="grid md:grid-cols-2 gap-3">
            <ChartCard title="Resting heart rate — 30d trend">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartDays}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" />
                  <YAxis domain={["dataMin - 3", "dataMax + 3"]} {...axisProps} width={32} />
                  <Tooltip {...tooltipStyle} />
                  <Line type="monotone" dataKey="restingHr" name="resting HR" stroke="#fb7185" strokeWidth={2.5} dot={false} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Body battery high / low — 30d">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartDays}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" />
                  <YAxis domain={[0, 100]} {...axisProps} width={32} />
                  <Tooltip {...tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="bodyBatteryHigh" name="morning high" stroke="#34d399" strokeWidth={2.5} dot={false} connectNulls />
                  <Line type="monotone" dataKey="bodyBatteryLow" name="evening low" stroke="#f87171" strokeWidth={1.5} dot={false} connectNulls strokeDasharray="4 4" />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          {/* recent activities — pushed to the bottom, full width */}
          <div className="rounded-xl border border-border bg-card">
            <div className="px-4 py-3 border-b border-border text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-2">
              <Activity className="size-3.5" />
              Recent activities
            </div>
            {activities.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">
                no activities synced yet
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-muted-foreground border-b border-border">
                    <th className="text-left font-normal px-4 py-2">Activity</th>
                    <th className="text-left font-normal px-4 py-2">When</th>
                    <th className="text-right font-normal px-4 py-2">Duration</th>
                    <th className="text-right font-normal px-4 py-2">Distance</th>
                    <th className="text-right font-normal px-4 py-2">Avg HR</th>
                    <th className="text-right font-normal px-4 py-2">Max HR</th>
                    <th className="text-right font-normal px-4 py-2 hidden md:table-cell">Cal</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.slice(0, 15).map((a) => (
                    <tr key={a.garminId} className="border-b border-border/50 last:border-0">
                      <td className="px-4 py-2">
                        <div className="font-medium">{a.name}</div>
                        <div className="text-xs text-muted-foreground">{a.type}</div>
                      </td>
                      <td className="px-4 py-2 text-muted-foreground">
                        {a.startTime
                          ? new Date(a.startTime).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                            })
                          : "—"}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">{fmtDuration(a.durationSec)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{fmtDist(a.distanceM)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{a.avgHr ?? "—"}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{a.maxHr ?? "—"}</td>
                      <td className="px-4 py-2 text-right tabular-nums hidden md:table-cell">
                        {a.calories ? Math.round(a.calories) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
