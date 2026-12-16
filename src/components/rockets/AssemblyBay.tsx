"use client";

import { useMemo } from "react";
import { Layers, Lock, Plus, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ENGINES,
  FAMILY_COLORS,
  MIN_STAGE_PROP_T,
  VEHICLE_MAX_STAGES,
  computeVehicle,
  engineUnlocked,
  fmt,
  fmtInt,
  type Family,
  type StageCfg,
} from "./data";

// ------------------------------------------------------------------
// AssemblyBay — the design office. Allocate owned engines into up to
// 4 stages, set each stage's propellant load, and watch the real
// Tsiolkovsky math answer back: per-stage and total Δv, liftoff TWR,
// and the propellant bill the mission will charge you.
// ------------------------------------------------------------------

export function AssemblyBay({
  stages,
  enginesOwned,
  research,
  nextMission,
  onChange,
}: {
  stages: StageCfg[];
  enginesOwned: Record<string, number>;
  research: Record<string, boolean>;
  nextMission: number;
  onChange: (stages: StageCfg[]) => void;
}) {
  const perf = useMemo(
    () => computeVehicle(stages, { enginesOwned, research }),
    [stages, enginesOwned, research]
  );
  const usable = ENGINES.filter(
    (e) => engineUnlocked(e, research, nextMission) && (enginesOwned[e.id] ?? 0) > 0
  );

  const patch = (i: number, p: Partial<StageCfg>) =>
    onChange(stages.map((st, j) => (j === i ? { ...st, ...p } : st)));

  const addStage = () => {
    if (stages.length >= VEHICLE_MAX_STAGES) return;
    const pick = usable[usable.length - 1]; // highest-tech owned engine
    onChange([...stages, { engineId: pick?.id ?? "", count: 1, propT: 20 }]);
  };

  const removeStage = (i: number) => {
    if (stages.length <= 1) return;
    onChange(stages.filter((_, j) => j !== i));
  };

  const setEngine = (i: number, engineId: string) => {
    const owned = enginesOwned[engineId] ?? 0;
    const cur = stages[i];
    patch(i, { engineId, count: Math.max(1, Math.min(cur.count, owned || 1)) });
  };

  const twrCls = !perf.valid
    ? "text-muted-foreground"
    : perf.twr < 1.05
      ? "text-destructive"
      : perf.twr < 1.2
        ? "text-aether-warning"
        : "text-aether-success";

  return (
    <div className="aether-panel relative rounded-xl border border-border p-4">
      <div className="flex items-center gap-2">
        <h2 className="aether-section-heading flex items-center gap-2">
          <Layers className="size-4 text-primary" /> Assembly Bay
        </h2>
        <span className="ml-auto text-[10px] text-muted-foreground">
          allocate owned engines into stages — every engine adds its own mass
        </span>
      </div>

      <div className="mt-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
        <div className="flex items-center justify-between">
          <span className="aether-eyebrow text-primary">Vehicle Δv</span>
          <span className="font-mono text-lg font-semibold tabular-nums">
            {fmtInt(perf.dvTotal)}{" "}
            <span className="text-[11px] font-normal text-muted-foreground">m/s</span>
          </span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] font-mono">
          <div>
            <div className="text-[10px] text-muted-foreground">Liftoff TWR</div>
            <span className={cn("font-semibold", twrCls)}>{perf.twr.toFixed(2)}</span>
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground">Liftoff mass</div>
            {fmt(perf.liftoffT)} t
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground">Prop / payload</div>
            {fmt(perf.propT)} / {fmt(perf.payloadT)} t
          </div>
        </div>
        <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
          Δv = Σ Isp·g₀·ln(m₀/m_f), stacked from the uppermost stage down. Missions
          demand their full Δv budget, and stage 1 needs TWR ≥ 1.05 or the tower
          never lets go. Fueling charges the vehicle&apos;s total propellant load.
        </p>
      </div>

      <div className="mt-3 flex flex-col gap-2">
        {perf.stages.map((row, i) => {
          const cfg = row.cfg;
          const family = row.engine?.family as Family | undefined;
          return (
            <div
              key={i}
              className={cn(
                "rounded-lg border p-2.5",
                row.valid ? "border-border bg-card" : "border-aether-warning/40 bg-card"
              )}
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium">Stage {i + 1}</span>
                {i === 0 && (
                  <span className="rounded-full border border-primary/40 bg-primary/10 px-1.5 py-px text-[9px] text-primary">
                    liftoff
                  </span>
                )}
                {family && (
                  <span className={cn("text-[9px]", FAMILY_COLORS[family])}>{family}</span>
                )}
                <span className="ml-auto font-mono text-[10px] tabular-nums text-muted-foreground">
                  Δv {fmtInt(row.dv)} m/s
                </span>
                <button
                  onClick={() => removeStage(i)}
                  disabled={stages.length <= 1}
                  className="rounded p-0.5 text-muted-foreground transition-colors hover:text-destructive disabled:opacity-30"
                  title="Remove stage"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>

              <div className="mt-1.5 flex items-center gap-1.5">
                <select
                  value={cfg.engineId}
                  onChange={(e) => setEngine(i, e.target.value)}
                  className="h-7 min-w-0 flex-1 rounded-md border border-border bg-background px-1.5 text-[11px] outline-none focus:border-primary/50"
                >
                  <option value="" disabled>
                    {usable.length ? "select engine…" : "buy an engine first"}
                  </option>
                  {usable.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ×{enginesOwned[e.id] ?? 0} · {e.thrustKn} kN · Isp {e.ispVac} s
                    </option>
                  ))}
                </select>
                <div className="flex h-7 items-center rounded-md border border-border">
                  <button
                    onClick={() => patch(i, { count: Math.max(1, cfg.count - 1) })}
                    className="px-2 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    disabled={cfg.count <= 1}
                  >
                    −
                  </button>
                  <span className="w-7 text-center font-mono text-[11px] tabular-nums">
                    {cfg.count}
                  </span>
                  <button
                    onClick={() =>
                      patch(i, {
                        count: Math.min(enginesOwned[cfg.engineId] ?? 0, cfg.count + 1),
                      })
                    }
                    className="px-2 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    disabled={cfg.count >= (enginesOwned[cfg.engineId] ?? 0)}
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="range"
                  min={MIN_STAGE_PROP_T}
                  max={Math.max(500, cfg.propT)}
                  step={5}
                  value={Math.min(cfg.propT, Math.max(500, cfg.propT))}
                  onChange={(e) => patch(i, { propT: +e.target.value })}
                  className="min-w-0 flex-1 accent-[#008cff]"
                />
                <input
                  type="number"
                  min={MIN_STAGE_PROP_T}
                  step={5}
                  value={cfg.propT}
                  onChange={(e) => {
                    const v = Math.round(+e.target.value / 5) * 5;
                    if (!isNaN(v)) patch(i, { propT: Math.max(MIN_STAGE_PROP_T, Math.min(5_000_000, v)) });
                  }}
                  className="h-7 w-20 shrink-0 rounded-md border border-border bg-background px-1.5 text-right font-mono text-[11px] tabular-nums outline-none focus:border-primary/50"
                />
                <span className="shrink-0 text-[10px] text-muted-foreground">t prop</span>
              </div>

              <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[10px] text-muted-foreground">
                <span>
                  dry {fmt(row.dryT)} t · wet {fmt(row.wetT)} t · thrust{" "}
                  {fmtInt(row.thrustKn)} kN
                </span>
                {!row.valid && (
                  <span className="flex shrink-0 items-center gap-1 text-aether-warning">
                    <X className="size-3" />
                    {row.engine
                      ? `needs ${cfg.count}× ${row.engine.name} (own ${enginesOwned[cfg.engineId] ?? 0})`
                      : "no engine selected"}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <Lock className="size-3" /> hardware is shared: allocation requires ownership,
          not consumption
        </span>
        <button
          onClick={addStage}
          disabled={stages.length >= VEHICLE_MAX_STAGES}
          className={cn(
            "flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] transition-colors",
            stages.length < VEHICLE_MAX_STAGES
              ? "border-primary/40 bg-primary/10 hover:bg-primary/20"
              : "border-border bg-muted/40 text-muted-foreground opacity-60"
          )}
        >
          <Plus className="size-3" /> Add stage ({stages.length}/{VEHICLE_MAX_STAGES})
        </button>
      </div>
    </div>
  );
}
