"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Atom,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Factory,
  Flame,
  FlaskConical,
  Fuel,
  Gauge,
  GraduationCap,
  Info,
  Layers,
  Lock,
  Rocket,
  RotateCcw,
  Sparkles,
  Thermometer,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ENGINES,
  FAMILY_BG,
  FAMILY_COLORS,
  ENGINE_TIER_CAP,
  K_PER_CLICK_T,
  MISSIONS,
  PERKS,
  PLANT_LINES,
  PLANT_PUMP_MARGIN,
  PLANT_PUMP_MAX,
  PLANT_REACTOR_MAX,
  PLANT_REACTOR_MULT,
  PLANT_VESSEL_MAX,
  PLANT_VESSEL_MULT,
  PROPELLANTS,
  RESEARCH,
  ROCKETRY_UNLOCK_LIFETIME_T,
  TANK_BASE_CAP_T,
  TANK_BASE_COST_T,
  TANK_CAP_GROWTH,
  TANK_COST_GROWTH,
  VESSEL_CAP_BONUS,
  computeVehicle,
  engineUnlocked,
  fmt,
  fmtInt,
  fmtTime,
  kToC,
  type Cert,
  type EngineDef,
  type Family,
  type Milestone,
  type MilestoneCtx,
  type PlantLine,
  type StageCfg,
  type VehiclePerf,
} from "./data";
import { AssemblyBay } from "./AssemblyBay";
import { Boards } from "./Boards";
import { Milestones } from "./Milestones";

const SAVE_KEY = "rocket-idle.v1";
const TICK_MS = 100;
const SAVE_EVERY_MS = 10_000;
const OFFLINE_CAP_S = 8 * 3600;

interface LaunchEntry {
  name: string;
  rd: number;
  ve: number;
  at: number;
}

interface PlantLineState {
  r: number; // reactor levels
  p: number; // transfer pump levels
  v: number; // pressure vessel levels
}

interface GameState {
  propT: number;
  rd: number;
  ve: number;
  engines: Record<string, number>;
  research: Record<string, boolean>;
  perks: Record<string, number>;
  plant: { tankLvl: number; lines: Record<string, PlantLineState> };
  nextMission: number; // index into MISSIONS
  missionCompletions: Record<number, number>;
  active: { mission: number; progress: number } | null;
  launches: number;
  lifetimeT: number;
  lastSeen: number;
  launchLog: LaunchEntry[];
  vehicle: StageCfg[];
  certs: Record<string, true>;
  milestones: Record<string, true>;
}

const DEFAULT_STATE: GameState = {
  propT: 0,
  rd: 0,
  ve: 0,
  engines: {},
  research: {},
  perks: {},
  plant: { tankLvl: 0, lines: {} },
  nextMission: 0,
  missionCompletions: {},
  active: null,
  launches: 0,
  lifetimeT: 0,
  lastSeen: 0,
  launchLog: [],
  vehicle: [{ engineId: "solid0", count: 1, propT: 30 }],
  certs: {},
  milestones: {},
};

function loadState(): GameState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return DEFAULT_STATE;
    return { ...DEFAULT_STATE, ...(JSON.parse(raw) as Partial<GameState>) };
  } catch {
    return DEFAULT_STATE;
  }
}

export function RocketIdle() {
  const [s, setS] = useState<GameState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [offlineGain, setOfflineGain] = useState<number | null>(null);
  const [autoPumpOn, setAutoPumpOn] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [codexTab, setCodexTab] = useState<"prop" | "eng" | "eq" | "boards">("prop");
  const [calcIsp, setCalcIsp] = useState(350);
  const [calcMr, setCalcMr] = useState(10);

  // hydrate + offline gains (deferred one frame so localStorage reads
  // never race hydration; setState runs in a callback, not the effect body)
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const loaded = loadState();
      const next = { ...loaded };
      if (loaded.lastSeen > 0) {
        const away = Math.min(
          OFFLINE_CAP_S,
          Math.max(0, (Date.now() - loaded.lastSeen) / 1000)
        );
        const gain = productionPerSec(loaded) * away * 0.5;
        if (gain > 0.5) {
          const cap = tankCapacity(next);
          const actual = Math.max(0, Math.min(gain, cap - next.propT));
          next.propT += actual;
          next.lifetimeT += actual;
          if (actual > 0.5) setOfflineGain(actual);
        }
      }
      next.lastSeen = Date.now();
      setS(next);
      setHydrated(true);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  // tick
  useEffect(() => {
    if (!hydrated) return;
    const id = setInterval(() => {
      setS((prev) => tick(prev, autoPumpOn));
    }, TICK_MS);
    return () => clearInterval(id);
  }, [hydrated, autoPumpOn]);

  // save
  useEffect(() => {
    if (!hydrated) return;
    const save = () =>
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({ ...s, lastSeen: Date.now() })
      );
    const id = setInterval(save, SAVE_EVERY_MS);
    const onHide = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", save);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", save);
      save();
    };
  }, [hydrated, s]);

  const pps = useMemo(() => productionPerSec(s), [s]);
  const clickT = useMemo(() => clickPower(s), [s]);
  const stage = s.nextMission; // completed mission count == stage reached
  const perf = useMemo(
    () => computeVehicle(s.vehicle, { enginesOwned: s.engines, research: s.research }),
    [s.vehicle, s.engines, s.research]
  );

  // Ref mirrors latest state so event handlers can read it outside updaters
  // (StrictMode double-invokes updater functions — side effects like toasts
  // must not live inside them).
  const sRef = useRef(s);
  useEffect(() => {
    sRef.current = s;
  }, [s]);

  const doPump = () => {
    const p = sRef.current;
    const gain = clickPower(p);
    const cap = tankCapacity(p);
    const actual = Math.max(0, Math.min(gain, cap - p.propT));
    setS({ ...p, propT: p.propT + actual, lifetimeT: p.lifetimeT + actual });
  };

  const buyTank = () => {
    const p = sRef.current;
    const cost = tankUpgradeCost(p);
    if (p.propT < cost) return;
    setS({
      ...p,
      propT: p.propT - cost,
      plant: { ...p.plant, tankLvl: p.plant.tankLvl + 1 },
    });
  };

  const buyPlantUpgrade = (family: Family, track: "r" | "p" | "v") => {
    const p = sRef.current;
    const line = PLANT_LINES.find((l) => l.family === family);
    if (!line) return;
    const cur = lineOf(p, family);
    const lvl = cur[track];
    const max =
      track === "r" ? PLANT_REACTOR_MAX : track === "p" ? PLANT_PUMP_MAX : PLANT_VESSEL_MAX;
    if (lvl >= max) return;
    const cost = plantUpgradeCost(line, track, lvl);
    if (p.propT < cost) return;
    setS({
      ...p,
      propT: p.propT - cost,
      plant: {
        ...p.plant,
        lines: {
          ...p.plant.lines,
          [family]: { ...cur, [track]: lvl + 1 },
        },
      },
    });
  };

  const buyEngine = (id: string, n: number) => {
    const p = sRef.current;
    const def = ENGINES.find((e) => e.id === id);
    if (!def) return;
    const owned = p.engines[id] ?? 0;
    const cost = engineCost(def, owned, n);
    if (p.propT < cost || owned + n > ENGINE_TIER_CAP) return;
    setS({
      ...p,
      propT: p.propT - cost,
      engines: { ...p.engines, [id]: owned + n },
    });
  };

  const buyResearch = (id: string) => {
    const p = sRef.current;
    const node = RESEARCH.find((r) => r.id === id);
    if (!node || p.research[id] || p.rd < node.costRd) return;
    if (node.prereq && !p.research[node.prereq]) return;
    if (node.unlockStage != null && p.nextMission < node.unlockStage) return;
    setS({
      ...p,
      rd: p.rd - node.costRd,
      research: { ...p.research, [id]: true },
    });
    toast.success(`${node.name} researched`, {
      description: node.effect ?? node.desc,
    });
  };

  const buyPerk = (id: string) => {
    const p = sRef.current;
    const perk = PERKS.find((x) => x.id === id);
    if (!perk) return;
    const lvl = p.perks[id] ?? 0;
    const cost = perk.baseCost * (lvl + 1);
    if (lvl >= perk.max || p.ve < cost) return;
    setS({
      ...p,
      ve: p.ve - cost,
      perks: { ...p.perks, [id]: lvl + 1 },
    });
  };

  const updateStages = (stages: StageCfg[]) => {
    setS({ ...sRef.current, vehicle: stages });
  };

  const startMission = (idx: number) => {
    const p = sRef.current;
    if (!rocketryUnlocked(p)) return;
    if (p.active) return;
    const m = MISSIONS[idx];
    const vp = computeVehicle(p.vehicle, { enginesOwned: p.engines, research: p.research });
    const cost = missionFuel(p, idx, vp);
    if (!m || !vp.valid || p.propT < cost) return;
    if (vp.dvTotal < m.dv) {
      toast.error(`${m.name} — range safety refuses the launch`, {
        description: `Vehicle Δv ${fmtInt(vp.dvTotal)} m/s < required ${fmtInt(
          m.dv
        )} m/s. Add a stage, more propellant, or better Isp.`,
      });
      return;
    }
    if (vp.twr < 1.05) {
      toast.error(`${m.name} — gravity wins`, {
        description: `Liftoff TWR ${vp.twr.toFixed(
          2
        )} < 1.05. More thrust in stage 1, or less mass above it.`,
      });
      return;
    }
    setS({
      ...p,
      propT: p.propT - cost,
      active: { mission: idx, progress: 0 },
    });
    toast(`${m.name} — launch commit`, {
      description: `${fmtInt(vp.dvTotal)} m/s budget (margin ${fmtInt(
        vp.dvTotal - m.dv
      )}) · TWR ${vp.twr.toFixed(2)} · ${fmt(cost)} t fueled`,
    });
  };

  const abortMission = () => {
    const p = sRef.current;
    setS({ ...p, active: null });
  };

  const claimMilestone = (m: Milestone) => {
    const p = sRef.current;
    if (p.milestones[m.id] || !m.check(milestoneCtx(p, perf))) return;
    setS({
      ...p,
      ve: p.ve + m.rewardVe,
      milestones: { ...p.milestones, [m.id]: true },
    });
    toast.success(`Milestone — ${m.name}`, {
      description: `+${m.rewardVe} VE flight proven`,
    });
  };

  const answerCert = (cert: Cert, choice: number) => {
    const p = sRef.current;
    if (p.certs[cert.id] || choice !== cert.answer) return;
    setS({
      ...p,
      rd: p.rd + cert.rewardRd,
      certs: { ...p.certs, [cert.id]: true },
    });
    toast.success("Board passed", {
      description: `${cert.q.slice(0, 48)}… +${cert.rewardRd} RD`,
    });
  };

  const reset = () => {
    if (!window.confirm("Reset Rocket Lab Works? All progress is lost.")) return;
    localStorage.removeItem(SAVE_KEY);
    setS(DEFAULT_STATE);
    setOfflineGain(null);
  };

  // Toast on each completed launch.
  const prevLaunches = useRef<number | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    const prev = prevLaunches.current;
    prevLaunches.current = s.launches;
    if (prev != null && s.launches > prev) {
      const last = s.launchLog[s.launchLog.length - 1];
      if (last) {
        toast.success(`${last.name} — mission complete`, {
          description: `+${last.rd} RD · +${last.ve} VE`,
        });
      }
    }
  }, [hydrated, s.launches, s.launchLog]);

  if (!hydrated) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
        Spinning up turbopumps…
      </div>
    );
  }

  const activeMission =
    s.active != null ? MISSIONS[s.active.mission] : null;

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Header */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Rocket className="size-5 text-primary" />
        <h1 className="aether-page-title">Rocket Lab Works</h1>
        <span className="aether-eyebrow text-muted-foreground">
          incremental rocketry
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
          <StatChip icon={Fuel} label="Propellant" value={`${fmt(s.propT)} t`} sub={`+${fmt(pps)} t/s`} />
          <StatChip icon={FlaskConical} label="Research" value={fmtInt(s.rd)} sub="data" accent />
          <StatChip icon={Sparkles} label="Flight proven" value={fmtInt(s.ve)} sub="VE" />
          <StatChip icon={Layers} label="Vehicle" value={`${fmtInt(perf.dvTotal)} m/s`} sub={`TWR ${perf.twr.toFixed(2)}`} />
          <StatChip icon={Rocket} label="Launches" value={fmtInt(s.launches)} sub={`Stage ${Math.min(stage + 1, MISSIONS.length)}`} />
          <button
            onClick={reset}
            title="Reset game"
            className="rounded-md border border-border p-1.5 text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      </header>

      {offlineGain != null && (
        <div className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-foreground/80 flex items-center gap-2">
          <Zap className="size-3.5 text-primary" />
          Tanks kept topping off while you were away: +{fmt(offlineGain)} t
          propellant (50% rate, 8h cap).
        </div>
      )}

      {/* ------- The yard — depot + launch complex, full width ------- */}
      <div className="aether-panel relative rounded-xl border border-border p-4">
        <div className="flex items-center gap-2">
          <h2 className="aether-section-heading flex items-center gap-2">
            <Flame className="size-4 text-orange-400" /> The Yard
            {rocketryUnlocked(s) && (
              <>
                {" "}— Launch Complex{" "}
                {Math.min((s.active?.mission ?? s.nextMission) + 1, MISSIONS.length)}A
              </>
            )}
          </h2>
          <span className="ml-auto text-[10px] text-muted-foreground">
            {rocketryUnlocked(s)
              ? "the depot fills out with every pump, vessel and tank you buy — the complex grows with every stage you fly"
              : `fuel production first — the launch complex breaks ground at ${fmt(ROCKETRY_UNLOCK_LIFETIME_T)} t lifetime propellant`}
          </span>
        </div>
        <div className="mt-2 grid gap-2 lg:grid-cols-2">
          <div className="relative overflow-hidden rounded-lg border border-border/60 bg-[#0a1220]">
            <span className="absolute left-2 top-1.5 z-10 font-mono text-[9px] uppercase tracking-widest text-foreground/40">
              Fuel Depot
            </span>
            <FuelDepot state={s} />
          </div>
          <div className="relative overflow-hidden rounded-lg border border-border/60 bg-[#0a1220]">
            <span className="absolute left-2 top-1.5 z-10 font-mono text-[9px] uppercase tracking-widest text-foreground/40">
              {rocketryUnlocked(s) ? "Launch Complex" : "Fenced Off"}
            </span>
            {rocketryUnlocked(s) ? (
              <LaunchPad
                tier={Math.min(s.active?.mission ?? s.nextMission, MISSIONS.length - 1)}
                active={s.active != null}
                progress={s.active?.progress ?? 0}
                missionName={activeMission?.name ?? null}
              />
            ) : (
              <ConstructionLot progress={s.lifetimeT / ROCKETRY_UNLOCK_LIFETIME_T} />
            )}
          </div>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto lg:overflow-hidden lg:grid-cols-[minmax(320px,1.05fr)_minmax(300px,0.95fr)_minmax(340px,1.1fr)]">
        {/* ------- Propulsion bay ------- */}
        <section className="aether-panel relative rounded-xl border border-border p-4 flex flex-col gap-3 lg:overflow-y-auto scrollbar-hidden">
          <h2 className="aether-section-heading flex items-center gap-2">
            <Gauge className="size-4 text-primary" /> Propulsion Bay
          </h2>

          <PumpButton
            clickT={clickT}
            auto={autoPumpOn && (s.perks.p_umbilical ?? 0) > 0}
            onPump={doPump}
          />

          <TankGauge state={s} onExpand={buyTank} />

          <FamilyMults state={s} />

          {(s.perks.p_umbilical ?? 0) > 0 && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={autoPumpOn}
                onChange={(e) => setAutoPumpOn(e.target.checked)}
                className="accent-[#008cff]"
              />
              Autoloader engaged (pumps every second)
            </label>
          )}

          <div className="mt-1 flex flex-col gap-2">
            {ENGINES.map((e) => (
              <EngineCard
                key={e.id}
                def={e}
                state={s}
                expanded={!!expanded[e.id]}
                onToggle={() =>
                  setExpanded((x) => ({ ...x, [e.id]: !x[e.id] }))
                }
                onBuy={buyEngine}
              />
            ))}
          </div>

          <div className="mt-2 border-t border-border pt-3">
            <h2 className="aether-section-heading flex items-center gap-2">
              <Factory className="size-4 text-aether-warning" /> Propellant Plant
            </h2>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Where the propellant actually comes from. Reactors run the
              chemistry, transfer pumps move product to the tank farm, and
              pressure vessels store it dense. Starve any one of the three and
              the line stalls.
            </p>
            <PlantSection state={s} onBuy={buyPlantUpgrade} />
          </div>
        </section>

        {/* ------- Mission control ------- */}
        <section className="flex flex-col gap-4 lg:overflow-y-auto scrollbar-hidden">
          {!rocketryUnlocked(s) ? (
            <div className="aether-panel relative rounded-xl border border-border p-4">
              <h2 className="aether-section-heading flex items-center gap-2">
                <Lock className="size-4 text-muted-foreground" /> Rocketry Division
              </h2>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                Nobody hands you a launch pad on day one. Prove the plant can
                actually manufacture propellant at scale — the board releases
                the vehicle assembly bay and launch complex at{" "}
                {fmt(ROCKETRY_UNLOCK_LIFETIME_T)} t lifetime production.
              </p>
              <div className="mt-3 flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">Lifetime manufactured</span>
                <span className="font-mono text-foreground/80">
                  {fmt(s.lifetimeT)} / {fmt(ROCKETRY_UNLOCK_LIFETIME_T)} t
                </span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-200"
                  style={{
                    width: `${Math.min(100, (s.lifetimeT / ROCKETRY_UNLOCK_LIFETIME_T) * 100)}%`,
                  }}
                />
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">
                Until then: engines, reactors, pumps, vessels, tanks. The yard
                is watching.
              </p>
            </div>
          ) : (
            <>
              <AssemblyBay
                stages={s.vehicle}
                enginesOwned={s.engines}
                research={s.research}
                nextMission={s.nextMission}
                onChange={updateStages}
              />
              <div className="aether-panel relative rounded-xl border border-border p-4">
                <h2 className="aether-section-heading flex items-center gap-2">
                  <Rocket className="size-4 text-primary" /> Mission Control
                </h2>

            {activeMission && s.active ? (
              <div className="mt-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{activeMission.name}</span>
                  <span className="text-primary font-mono text-xs">
                    {fmtTime(
                      Math.max(
                        0,
                        (1 - s.active.progress) *
                          activeMission.durationS *
                          missionPaceDivisor(s)
                      )
                    )}
                  </span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-100"
                    style={{ width: `${s.active.progress * 100}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {activeMission.deltaTwrNote} Burn rate scales with propellant
                  production.
                </p>
                <button
                  onClick={abortMission}
                  className="mt-2 text-[11px] text-muted-foreground underline-offset-2 hover:underline"
                >
                  Abort (propellant is lost — just like a real RUD)
                </button>
              </div>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                {MISSIONS.map((m, i) => {
                  const unlocked = i <= s.nextMission;
                  const completed = s.missionCompletions[i] ?? 0;
                  const fuel = missionFuel(s, i, perf);
                  const afford = s.propT >= fuel;
                  const isNext = i === s.nextMission;
                  const dvOk = perf.dvTotal >= m.dv;
                  const twrOk = perf.twr >= 1.05;
                  const flyable = perf.valid && dvOk && twrOk;
                  if (!unlocked) return null;
                  return (
                    <button
                      key={m.name}
                      onClick={() => startMission(i)}
                      disabled={!flyable || !afford}
                      className={cn(
                        "rounded-lg border p-3 text-left transition-colors",
                        isNext
                          ? "border-primary/40 bg-primary/5 hover:bg-primary/10"
                          : "border-border bg-card hover:bg-accent/40",
                        !afford && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium flex items-center gap-1.5">
                          {isNext && (
                            <span className="aether-dot bg-primary text-primary" />
                          )}
                          {m.name}
                          {completed > 0 && (
                            <span className="text-[10px] text-muted-foreground">
                              ×{completed}
                            </span>
                          )}
                        </span>
                        <span className="text-xs text-muted-foreground font-mono">
                          {m.dv.toLocaleString()} m/s
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>
                          Fuel: {fmt(fuel)} t · {fmtTime(m.durationS)}
                        </span>
                        <span className="text-aether-success">
                          +{m.rewardRd} RD, +{i + 1} VE
                        </span>
                      </div>
                      <div
                        className={cn(
                          "mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10px]",
                          flyable ? "text-aether-success" : "text-destructive"
                        )}
                      >
                        <span>
                          {perf.valid ? (dvOk ? "✓" : "✗") : "✗"} vehicle Δv{" "}
                          {fmtInt(perf.dvTotal)} / {m.dv.toLocaleString()} m/s
                        </span>
                        {!perf.valid && <span>✗ assemble the vehicle first</span>}
                        {perf.valid && !dvOk && <span>✗ Δv shortfall</span>}
                        {perf.valid && !twrOk && (
                          <span>✗ TWR {perf.twr.toFixed(2)} — gravity wins</span>
                        )}
                      </div>
                    </button>
                  );
                })}
                {s.nextMission >= MISSIONS.length && (
                  <p className="text-[11px] text-muted-foreground">
                    Every stage flown. Keep repeating missions for RD/VE — deep
                    space is a marathon.
                  </p>
                )}
              </div>
            )}
              </div>
            </>
          )}

          {s.launchLog.length > 0 && (
            <div className="aether-panel relative rounded-xl border border-border p-4">
              <h2 className="aether-section-heading">Launch Log</h2>
              <div className="mt-2 flex flex-col gap-1">
                {s.launchLog
                  .slice()
                  .reverse()
                  .map((l, i) => (
                    <div
                      key={`${l.at}-${i}`}
                      className="flex items-center justify-between text-[11px]"
                    >
                      <span className="text-foreground/80">{l.name}</span>
                      <span className="text-muted-foreground font-mono">
                        +{l.rd} RD · +{l.ve} VE ·{" "}
                        {new Date(l.at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          <Milestones
            ctx={milestoneCtx(s, perf)}
            claimed={s.milestones}
            onClaim={claimMilestone}
          />

          {/* Upgrades */}
          <div className="aether-panel relative rounded-xl border border-border p-4">
            <h2 className="aether-section-heading flex items-center gap-2">
              <Sparkles className="size-4 text-aether-warning" /> Flight-Proven
              Upgrades
            </h2>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Vehicle Elements (VE) come from missions — hardware that flew and
              taught us something.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {PERKS.map((p) => {
                const lvl = s.perks[p.id] ?? 0;
                const cost = p.baseCost * (lvl + 1);
                const maxed = lvl >= p.max;
                const afford = s.ve >= cost;
                return (
                  <button
                    key={p.id}
                    onClick={() => buyPerk(p.id)}
                    disabled={maxed || !afford}
                    className={cn(
                      "rounded-lg border border-border bg-card p-2.5 text-left transition-colors",
                      !maxed && afford && "hover:bg-accent/40",
                      (maxed || !afford) && "opacity-60 cursor-not-allowed"
                    )}
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{p.name}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {maxed ? "MAX" : `${cost} VE`} · lv {lvl}/{p.max}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {p.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Research */}
          <div className="aether-panel relative rounded-xl border border-border p-4">
            <h2 className="aether-section-heading flex items-center gap-2">
              <FlaskConical className="size-4 text-aether-success" /> Research
            </h2>
            <div className="mt-3 flex flex-col gap-2">
              {RESEARCH.map((r) => {
                const owned = !!s.research[r.id];
                const stageOk =
                  r.unlockStage == null || s.nextMission >= r.unlockStage;
                const prereqOk = !r.prereq || s.research[r.prereq];
                const locked = !stageOk || !prereqOk;
                const afford = s.rd >= r.costRd;
                return (
                  <button
                    key={r.id}
                    onClick={() => buyResearch(r.id)}
                    disabled={owned || locked || !afford}
                    className={cn(
                      "rounded-lg border p-2.5 text-left transition-colors",
                      owned
                        ? "border-aether-success/40 bg-aether-success/5"
                        : locked
                          ? "border-border/60 bg-card opacity-50 cursor-not-allowed"
                          : afford
                            ? "border-border bg-card hover:bg-accent/40"
                            : "border-border bg-card opacity-60 cursor-not-allowed"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium flex items-center gap-1.5">
                        {locked ? (
                          <Lock className="size-3.5 text-muted-foreground" />
                        ) : owned ? (
                          <Sparkles className="size-3.5 text-aether-success" />
                        ) : null}
                        {r.name}
                      </span>
                      <span className="text-[11px] text-muted-foreground shrink-0">
                        {owned ? "researched" : `${r.costRd} RD`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {r.desc}
                    </p>
                    {!locked && r.effect && (
                      <p className="mt-1 text-[10px] font-medium text-aether-info">
                        {r.effect}
                      </p>
                    )}
                    {!stageOk && (
                      <p className="mt-1 text-[10px] text-aether-warning">
                        Requires reaching{" "}
                        {MISSIONS[r.unlockStage ?? 0]?.stageLabel ??
                          `stage ${r.unlockStage}`}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* ------- Codex ------- */}
        <section className="aether-panel relative rounded-xl border border-border p-4 flex flex-col gap-3 lg:overflow-y-auto scrollbar-hidden">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-primary" />
            <h2 className="aether-section-heading">Rocket Codex</h2>
          </div>
          <div className="flex gap-1 rounded-lg border border-border bg-card p-1 text-xs">
            {(
              [
                ["prop", "Propellants", Fuel],
                ["eng", "Engine DB", Gauge],
                ["eq", "Rocket Eq.", Atom],
                ["boards", "Boards", GraduationCap],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setCodexTab(id)}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 transition-colors",
                  codexTab === id
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </div>

          {codexTab === "prop" && (
            <div className="flex flex-col gap-3">
              <CryoScale />
              {PROPELLANTS.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-border bg-card p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{p.name}</span>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {p.formula}
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <div className="text-muted-foreground">Boiling pt</div>
                      <div className="font-mono">
                        {p.boilingK == null
                          ? "ambient"
                          : `${p.boilingK} K (${kToC(p.boilingK)} °C)`}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Density</div>
                      <div className="font-mono">
                        {p.densityKgM3 ? `${p.densityKgM3} kg/m³` : "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Role</div>
                      <div>{p.role}</div>
                    </div>
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    <Thermometer className="mr-1 inline size-3" />
                    {p.handlingK}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-foreground/70">
                    {p.notes}
                  </p>
                </div>
              ))}
            </div>
          )}

          {codexTab === "eng" && (
            <div className="flex flex-col gap-2">
              {ENGINES.map((e) => {
                const unlocked = engineUnlocked(e, s.research, s.nextMission);
                return (
                  <div
                    key={e.id}
                    className={cn(
                      "rounded-lg border p-3",
                      unlocked
                        ? FAMILY_BG[e.family]
                        : "border-border/60 bg-card opacity-60"
                    )}
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">
                        {unlocked ? e.name : "???"}
                      </span>
                      <span
                        className={cn("text-[10px]", FAMILY_COLORS[e.family])}
                      >
                        {e.family}
                      </span>
                    </div>
                    {unlocked ? (
                      <>
                        <div className="mt-1 text-[10px] text-muted-foreground">
                          {e.real}
                        </div>
                        <div className="mt-1.5 grid grid-cols-3 gap-x-2 gap-y-1 text-[11px] font-mono">
                          <span>Isp vac {e.ispVac} s</span>
                          <span>
                            {e.ispSl ? `Isp SL ${e.ispSl} s` : "vac only"}
                          </span>
                          <span>{e.thrustKn} kN</span>
                          <span>
                            pc {e.chamberMpa ?? "—"} MPa
                          </span>
                          <span>
                            {e.mixtureRatio
                              ? `O/F ${e.mixtureRatio}`
                              : "no O/F"}
                          </span>
                          <span>
                            {e.throttlePct
                              ? `throttle ${e.throttlePct}%`
                              : "full thrust"}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-foreground/70">
                          {e.cycle}
                        </div>
                      </>
                    ) : (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Discover via research & missions.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {codexTab === "boards" && (
            <Boards
              passed={s.certs}
              nextMission={s.nextMission}
              onAnswer={answerCert}
            />
          )}

          {codexTab === "eq" && (
            <div className="flex flex-col gap-3 text-[12px]">
              <div className="rounded-lg border border-border bg-card p-3">
                <div className="font-medium text-sm">
                  Tsiolkovsky rocket equation
                </div>
                <div className="mt-2 rounded-md bg-muted px-3 py-2 font-mono text-sm text-center">
                  Δv = Isp · g₀ · ln(m₀ / m_f)
                </div>
                <p className="mt-2 text-muted-foreground leading-relaxed">
                  Δv depends on exhaust velocity (Isp·g₀) and the{" "}
                  <em>logarithm</em> of the mass ratio. That log is brutal:
                  doubling Δv roughly <em>squares</em> the propellant needed —
                  which is why stages exist. Drop empty tanks and engines, and
                  the next stage gets a fresh mass ratio.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-card p-3">
                <div className="font-medium text-sm mb-2">Try it</div>
                <label className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Isp</span>
                  <input
                    type="range"
                    min={200}
                    max={900}
                    step={5}
                    value={calcIsp}
                    onChange={(e) => setCalcIsp(+e.target.value)}
                    className="flex-1 accent-[#008cff]"
                  />
                  <span className="w-16 text-right font-mono">{calcIsp} s</span>
                </label>
                <label className="mt-1 flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Mass ratio</span>
                  <input
                    type="range"
                    min={1.5}
                    max={40}
                    step={0.5}
                    value={calcMr}
                    onChange={(e) => setCalcMr(+e.target.value)}
                    className="flex-1 accent-[#008cff]"
                  />
                  <span className="w-16 text-right font-mono">
                    {calcMr.toFixed(1)}
                  </span>
                </label>
                <div className="mt-3 rounded-md bg-primary/10 border border-primary/30 px-3 py-2 text-center font-mono">
                  Δv ≈{" "}
                  {(
                    calcIsp *
                    9.80665 *
                    Math.log(calcMr)
                  ).toLocaleString(undefined, { maximumFractionDigits: 0 })}{" "}
                  m/s
                </div>
                <p className="mt-2 text-muted-foreground">
                  LEO needs ~9,400 m/s. A single kerolox stage (Isp ~330 s)
                  needs mass ratio ~18 — nearly impossible structurally. Two
                  stages of ratio ~4 each do it easily.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-card p-3">
                <div className="font-medium text-sm mb-2">Field notes</div>
                <ul className="list-disc pl-4 space-y-1.5 text-muted-foreground leading-relaxed">
                  <li>
                    <b className="text-foreground">Isp</b> is seconds a
                    propellant can lift its own weight in 1 g — exhaust velocity
                    ÷ 9.80665.
                  </li>
                  <li>
                    <b className="text-foreground">TWR</b> must exceed ~1.2 at
                    liftoff or you don&apos;t leave the pad.
                  </li>
                  <li>
                    <b className="text-foreground">Gravity loss</b> ~1.5 km/s on
                    Earth ascent — thrusting sideways early wastes less.
                  </li>
                  <li>
                    <b className="text-foreground">Cryo temps:</b> LH2 20 K,
                    LCH4 112 K, LOX 90 K — below ~120 K everything is plumbing
                    nightmare territory.
                  </li>
                  <li>
                    <b className="text-foreground">Mixture ratio</b> runs
                    fuel-rich of stoichiometric: cooler exhaust, lighter
                    molecules, higher Isp.
                  </li>
                  <li>
                    <b className="text-foreground">Staging:</b> booster trades
                    Isp for thrust; upper stage trades thrust for vacuum Isp.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// mechanics
// ------------------------------------------------------------------

function lineOf(s: GameState, family: Family): PlantLineState {
  return s.plant.lines[family] ?? { r: 0, p: 0, v: 0 };
}

function plantLineUnlocked(s: GameState, line: PlantLine): boolean {
  if (line.needsTech && !s.research[line.needsTech]) return false;
  if (line.needsStage != null && s.nextMission < line.needsStage) return false;
  return true;
}

// effective reactor levels actually reaching the tank farm — excess
// reactors stall when transfer pumps can't move product fast enough
function effReactors(ls: PlantLineState): number {
  return Math.min(ls.r, ls.p + PLANT_PUMP_MARGIN);
}

function plantMult(ls: PlantLineState): number {
  let m = 1;
  const er = effReactors(ls);
  if (er > 0) m *= Math.pow(PLANT_REACTOR_MULT, er);
  if (ls.v > 0) m *= Math.pow(PLANT_VESSEL_MULT, ls.v);
  return m;
}

function tankCapacity(s: GameState): number {
  let vesselSum = 0;
  for (const l of PLANT_LINES) vesselSum += lineOf(s, l.family).v;
  return (
    TANK_BASE_CAP_T *
    Math.pow(TANK_CAP_GROWTH, s.plant.tankLvl) *
    (1 + VESSEL_CAP_BONUS * vesselSum)
  );
}

function tankUpgradeCost(s: GameState): number {
  return TANK_BASE_COST_T * Math.pow(TANK_COST_GROWTH, s.plant.tankLvl);
}

// the rocketry division only opens once you've proven the plant can
// actually manufacture propellant at scale — early game is pure fuel
function rocketryUnlocked(s: GameState): boolean {
  return s.lifetimeT >= ROCKETRY_UNLOCK_LIFETIME_T;
}

function plantUpgradeCost(
  line: PlantLine,
  track: "r" | "p" | "v",
  lvl: number
): number {
  const trackFactor = track === "r" ? 1 : track === "p" ? 0.6 : 0.8;
  return line.baseCostT * trackFactor * Math.pow(2.1, lvl);
}

function mults(s: GameState, family: Family): number {
  let m = 1;
  for (const r of RESEARCH) {
    if (!r.mult || !s.research[r.id]) continue;
    if (r.mult.family === "all" || r.mult.family === family) m *= r.mult.factor;
  }
  const densified = s.perks.p_densified ?? 0;
  if (densified > 0 && family !== "solid") m *= 1 + 0.1 * densified;
  m *= plantMult(lineOf(s, family));
  return m;
}

function productionPerSec(s: GameState): number {
  let p = 0;
  for (const e of ENGINES) {
    const n = s.engines[e.id] ?? 0;
    if (!n || !engineUnlocked(e, s.research, s.nextMission)) continue;
    p += e.baseRateTps * n * mults(s, e.family);
  }
  return p;
}

function clickPower(s: GameState): number {
  const inj = s.perks.p_injector ?? 0;
  const lifetimeScale = 1 + Math.min(4, Math.log10(Math.max(1, s.lifetimeT)) / 4);
  return K_PER_CLICK_T * (1 + 0.5 * inj) * lifetimeScale;
}

function engineCost(def: EngineDef, owned: number, n: number): number {
  // geometric series cost for buying n units starting at `owned`
  const r = def.costGrowth;
  return def.baseCostT * Math.pow(r, owned) * ((Math.pow(r, n) - 1) / (r - 1));
}

function missionFuel(s: GameState, idx: number, perf: VehiclePerf): number {
  const discount = 1 - 0.06 * (s.perks.p_standard ?? 0);
  const repeatFactor = 1 + 0.15 * (s.missionCompletions[idx] ?? 0);
  return perf.propT * discount * repeatFactor;
}

function milestoneCtx(s: GameState, perf: VehiclePerf): MilestoneCtx {
  return {
    launches: s.launches,
    lifetimeT: s.lifetimeT,
    nextMission: s.nextMission,
    researchOwned: Object.keys(s.research).length,
    certsPassed: Object.keys(s.certs).length,
    engines: s.engines,
    vehicle: { dvTotal: perf.dvTotal, twr: perf.twr, valid: perf.valid },
  };
}

function missionPaceDivisor(s: GameState): number {
  // Burn completes in `durationS` scaled by production vs. cost.
  const m = s.active ? MISSIONS[s.active.mission] : null;
  if (!m) return 1;
  const pps = productionPerSec(s);
  const vp = computeVehicle(s.vehicle, { enginesOwned: s.engines, research: s.research });
  const pace = Math.min(2, 0.4 + (pps * m.durationS) / Math.max(1, vp.propT));
  return 1 / pace;
}

function tick(prev: GameState, autoPump: boolean): GameState {
  const dt = TICK_MS / 1000;
  let s = prev;
  const pps = productionPerSec(s);
  let propGain = pps * dt;
  if (autoPump && (s.perks.p_umbilical ?? 0) > 0) {
    propGain += clickPower(s) * dt; // ~1 click/s
  }
  // tank farm capacity: production past the cap is vented/flared off
  const cap = tankCapacity(s);
  const actual = Math.max(0, Math.min(propGain, cap - s.propT));
  s = {
    ...s,
    propT: Math.min(cap, s.propT + actual),
    lifetimeT: s.lifetimeT + actual,
  };

  if (s.active) {
    const m = MISSIONS[s.active.mission];
    const vp = computeVehicle(s.vehicle, { enginesOwned: s.engines, research: s.research });
    const pace = Math.min(
      2,
      0.4 + (pps * m.durationS) / Math.max(1, vp.propT)
    );
    const progress = s.active.progress + (dt / m.durationS) * pace;
    if (progress >= 1) {
      const idx = s.active.mission;
      const isNew = idx === s.nextMission;
      const rdGain = isNew ? m.rewardRd : Math.ceil(m.rewardRd / 2);
      const veGain = idx + 1;
      s = {
        ...s,
        active: null,
        rd: s.rd + rdGain,
        ve: s.ve + veGain,
        launches: s.launches + 1,
        nextMission: isNew
          ? Math.min(s.nextMission + 1, MISSIONS.length)
          : s.nextMission,
        missionCompletions: {
          ...s.missionCompletions,
          [idx]: (s.missionCompletions[idx] ?? 0) + 1,
        },
        launchLog: [
          ...s.launchLog.slice(-11),
          { name: m.name, rd: rdGain, ve: veGain, at: Date.now() },
        ],
      };
    } else {
      s = { ...s, active: { ...s.active, progress } };
    }
  }
  return s;
}

// ------------------------------------------------------------------
// small components
// ------------------------------------------------------------------

// ------------------------------------------------------------------
// LaunchPad — animated launch complex scene. The pad, tower, tanks,
// and the vehicle itself all evolve with mission stage (tier), with
// continuous ambient motion plus ignition/liftoff/ascent choreography
// driven by the active mission's progress.
// ------------------------------------------------------------------

const PAD_TIER_CFG = [
  { w: 6, h: 36, boosters: 0, body: "#b8b2a4", flame: "#ffc46b", nose: "#8f8a7c" },
  { w: 7, h: 42, boosters: 0, body: "#e8e4da", flame: "#ffc46b", nose: "#c9c4b6" },
  { w: 8, h: 50, boosters: 0, body: "#e8e4da", flame: "#ffb052", nose: "#d1662c" },
  { w: 8, h: 56, boosters: 0, body: "#e8e4da", flame: "#ffb052", nose: "#d1662c" },
  { w: 9, h: 62, boosters: 2, body: "#e8e4da", flame: "#ffab48", nose: "#d1662c" },
  { w: 10, h: 70, boosters: 2, body: "#e8e4da", flame: "#7fd8ff", nose: "#d1662c" },
  { w: 11, h: 80, boosters: 2, body: "#e8e4da", flame: "#7fd8ff", nose: "#d1662c" },
  { w: 12, h: 92, boosters: 2, body: "#e8e4da", flame: "#8fd0ff", nose: "#d1662c" },
  { w: 14, h: 106, boosters: 2, body: "#e8e4da", flame: "#8fd0ff", nose: "#d1662c" },
];

function padNoise(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// ------------------------------------------------------------------
// FuelDepot — animated tank-farm scene. Everything the player buys in
// the Propellant Plant physically fills this yard out:
//   tank farm level  → more/larger cryo storage tanks, fill = propT/cap
//   reactor levels   → distillation columns behind the farm
//   pump levels      → pump houses with spinning cranks up front
//   vessel levels    → horizontal pressure bullets on cradles
//   tanks full       → the flare stack lights off the overflow
// ------------------------------------------------------------------

function FuelDepot({ state }: { state: GameState }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last > 50) {
        last = now;
        setT(now / 1000);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const GROUND = 170;
  const cap = tankCapacity(state);
  const fill = Math.min(1, state.propT / cap);
  const full = state.propT >= cap * 0.999;

  let totalR = 0,
    totalP = 0,
    totalV = 0;
  for (const l of PLANT_LINES) {
    const ls = lineOf(state, l.family);
    totalR += ls.r;
    totalP += ls.p;
    totalV += ls.v;
  }

  const tankCount = Math.min(5, 1 + state.plant.tankLvl);
  const tankScale = 1 + Math.min(8, state.plant.tankLvl) * 0.05;
  const colCount = Math.min(4, Math.ceil(totalR / 3));
  const pumpCount = Math.min(4, Math.ceil(totalP / 3));
  const vesselCount = Math.min(3, Math.ceil(totalV / 4));

  const flick = Math.sin(t * 11) * 0.5 + Math.sin(t * 23.7) * 0.3 + Math.sin(t * 5.3) * 0.2;
  const pipePhase = (t * 18) % 12;

  // tank geometry
  const tankW = 22 * tankScale;
  const tankH = 36 * tankScale;
  const tankX0 = 92;
  const tankGap = 27;

  return (
    <svg
      viewBox="0 0 300 200"
      className="mx-auto block h-52 w-auto select-none sm:h-64 lg:h-72"
      role="img"
      aria-label="Fuel depot"
    >
      <defs>
        {Array.from({ length: tankCount }, (_, i) => (
          <clipPath key={i} id={`depotTank${i}`}>
            <rect
              x={tankX0 + i * tankGap}
              y={GROUND - tankH - 4}
              width={tankW}
              height={tankH}
              rx={tankW * 0.35}
            />
          </clipPath>
        ))}
      </defs>

      {/* ground */}
      <rect x="0" y={GROUND} width="300" height="30" fill="#0e1624" />
      <rect x="0" y={GROUND} width="300" height="2" fill="#1b2635" />
      {/* concrete apron */}
      <rect x="80" y={GROUND - 3} width="160" height="3" fill="#1a2331" />

      {/* ------- distillation columns (reactor levels) ------- */}
      {Array.from({ length: colCount }, (_, i) => {
        const cx = 22 + i * 18;
        const ch = 62 + ((i * 37) % 3) * 12;
        const topY = GROUND - ch;
        return (
          <g key={i}>
            <rect x={cx} y={topY} width="10" height={ch} fill="#232d3e" />
            <rect x={cx} y={topY} width="3" height={ch} fill="#2e3a4e" />
            {/* column trays */}
            {Array.from({ length: Math.floor(ch / 14) }, (_, k) => (
              <line key={k} x1={cx} y1={topY + 8 + k * 14} x2={cx + 10} y2={topY + 8 + k * 14} stroke="#38435a" strokeWidth="0.7" />
            ))}
            {/* blinking side light */}
            <circle
              cx={cx + 5}
              cy={topY + 3}
              r="1.2"
              fill="#ff5a5a"
              opacity={Math.sin(t * 3.1 + i * 1.7) > 0 ? 0.95 : 0.15}
              style={{ filter: "drop-shadow(0 0 3px #ff5a5a)" }}
            />
            {/* vapor wisp from the vent */}
            <circle
              cx={cx + 5 + padNoise(i * 3 + Math.floor(t)) * 4}
              cy={topY - 6 - ((t * 6 + i * 5) % 14)}
              r={1.6 + ((t * 6 + i * 5) % 14) * 0.1}
              fill="#8fb4d8"
              opacity={Math.max(0, 0.35 - ((t * 6 + i * 5) % 14) * 0.024)}
            />
          </g>
        );
      })}
      {colCount > 0 && (
        <text x="20" y={GROUND + 12} fontSize="5.5" fill="#5a7396" fontFamily="monospace">
          REFINERY
        </text>
      )}

      {/* ------- cryo storage tanks (tank farm level) ------- */}
      {Array.from({ length: tankCount }, (_, i) => {
        const x = tankX0 + i * tankGap;
        const bodyY = GROUND - tankH - 4;
        const liquidH = tankH * fill;
        return (
          <g key={i}>
            {/* shadowed shell */}
            <rect x={x} y={bodyY} width={tankW} height={tankH} rx={tankW * 0.35} fill="#2a3446" />
            {/* liquid fill, clipped to shell */}
            <g clipPath={`url(#depotTank${i})`}>
              <rect
                x={x}
                y={bodyY + tankH - liquidH}
                width={tankW}
                height={liquidH}
                fill="#1f9dff"
                opacity={0.75}
                style={{ filter: "drop-shadow(0 0 4px #1f9dff)" }}
              />
              {/* shimmering surface line */}
              <rect
                x={x}
                y={bodyY + tankH - liquidH - 0.8}
                width={tankW}
                height="1.6"
                fill="#9fdcff"
                opacity={0.6 + 0.3 * Math.sin(t * 4 + i)}
              />
            </g>
            {/* shell highlight + outline */}
            <rect x={x + 1.5} y={bodyY + 3} width={tankW * 0.22} height={tankH - 6} rx={tankW * 0.1} fill="#ffffff" opacity="0.14" />
            <rect x={x} y={bodyY} width={tankW} height={tankH} rx={tankW * 0.35} fill="none" stroke="#46546e" strokeWidth="1" />
            {/* legs */}
            <line x1={x + 3} y1={GROUND - 4} x2={x + 2} y2={GROUND} stroke="#46546e" strokeWidth="1.2" />
            <line x1={x + tankW - 3} y1={GROUND - 4} x2={x + tankW - 2} y2={GROUND} stroke="#46546e" strokeWidth="1.2" />
            {/* vent vapor when partially full */}
            {!full && fill < 0.98 && (
              <circle
                cx={x + tankW / 2 + padNoise(i * 7 + Math.floor(t * 2)) * 3}
                cy={bodyY - 4 - ((t * 5 + i * 3) % 12)}
                r={1.3 + ((t * 5 + i * 3) % 12) * 0.12}
                fill="#a8c4e0"
                opacity={Math.max(0, 0.3 - ((t * 5 + i * 3) % 12) * 0.024)}
              />
            )}
          </g>
        );
      })}
      <text x={tankX0} y={GROUND + 12} fontSize="5.5" fill="#5a7396" fontFamily="monospace">
        TANK FARM — {Math.round(fill * 100)}%
      </text>

      {/* ------- feed pipes: columns → pumps → tanks ------- */}
      {pumpCount > 0 && (
        <g stroke="#3f5471" strokeWidth="1.6" fill="none">
          <line x1="30" y1={GROUND - 8} x2={tankX0 - 4} y2={GROUND - 8} />
          <line x1={tankX0 - 4} y1={GROUND - 8} x2={tankX0 - 4} y2={GROUND - 14} />
          {/* animated product flow */}
          <line
            x1="30" y1={GROUND - 8}
            x2={tankX0 - 4} y2={GROUND - 8}
            stroke="#4db8ff"
            strokeWidth="1"
            strokeDasharray="3 9"
            strokeDashoffset={-pipePhase}
            opacity="0.8"
            style={{ filter: "drop-shadow(0 0 2px #1f9dff)" }}
          />
        </g>
      )}

      {/* ------- pump houses (transfer pump levels) ------- */}
      {Array.from({ length: pumpCount }, (_, i) => {
        const px = 34 + i * 14;
        const py = GROUND - 16;
        const crankA = (t * (2 + i * 0.3) * 57.3) % 360;
        return (
          <g key={i}>
            <rect x={px} y={py} width="11" height="16" fill="#26303f" />
            <rect x={px} y={py} width="11" height="3" fill="#33445c" />
            {/* spinning crank wheel */}
            <g transform={`rotate(${crankA} ${px + 5.5} ${py + 9})`}>
              <circle cx={px + 5.5} cy={py + 9} r="3" fill="none" stroke="#5a7699" strokeWidth="1" />
              <line x1={px + 5.5} y1={py + 6} x2={px + 5.5} y2={py + 12} stroke="#5a7699" strokeWidth="0.8" />
            </g>
            {/* status led */}
            <circle
              cx={px + 9}
              cy={py + 1.5}
              r="0.8"
              fill={full ? "#ffb84d" : "#4dffa0"}
              opacity={Math.sin(t * 4 + i * 2) > -0.3 ? 1 : 0.3}
              style={{ filter: `drop-shadow(0 0 2px ${full ? "#ffb84d" : "#4dffa0"})` }}
            />
          </g>
        );
      })}
      {pumpCount > 0 && (
        <text x="30" y={GROUND + 12} fontSize="5.5" fill="#5a7396" fontFamily="monospace">
          PUMPS
        </text>
      )}

      {/* ------- pressure vessels (horizontal bullets) ------- */}
      {Array.from({ length: vesselCount }, (_, i) => {
        const vx = 236 - i * 2;
        const vy = GROUND - 12 - i * 11;
        return (
          <g key={i}>
            {/* cradles */}
            <line x1={vx + 3} y1={vy + 5} x2={vx + 3} y2={vy + 9} stroke="#38435a" strokeWidth="1.2" />
            <line x1={vx + 17} y1={vy + 5} x2={vx + 17} y2={vy + 9} stroke="#38435a" strokeWidth="1.2" />
            <rect x={vx} y={vy - 4} width="20" height="9" rx="4.5" fill="#2e3a4e" />
            <rect x={vx} y={vy - 4} width="20" height="9" rx="4.5" fill="none" stroke="#46546e" strokeWidth="0.8" />
            {/* pressure gauge glow */}
            <circle
              cx={vx + 10}
              cy={vy - 0.5}
              r="1"
              fill="#c9a4ff"
              opacity={0.5 + 0.35 * Math.sin(t * 5 + i * 2.4)}
              style={{ filter: "drop-shadow(0 0 2px #c9a4ff)" }}
            />
          </g>
        );
      })}

      {/* ------- flare stack — burns overflow when the farm is full ------- */}
      <g>
        <line x1="276" y1={GROUND} x2="276" y2="86" stroke="#38435a" strokeWidth="3" />
        <line x1="272" y1={GROUND} x2="276" y2="110" stroke="#2e3a4e" strokeWidth="1" />
        <line x1="280" y1={GROUND} x2="276" y2="110" stroke="#2e3a4e" strokeWidth="1" />
        {/* pilot flame, small and steady */}
        <polygon
          points={`274,86 278,86 276,${82 - flick}`}
          fill="#ffb84d"
          opacity="0.7"
          style={{ filter: "drop-shadow(0 0 2px #ffb84d)" }}
        />
        {/* full-farm flare: big angry flame */}
        {full && (
          <g>
            <polygon
              points={`272,86 280,86 276,${66 - flick * 4}`}
              fill="#ff8a3d"
              opacity={0.75 + flick * 0.15}
              style={{ filter: "drop-shadow(0 0 6px #ff8a3d)" }}
            />
            <polygon
              points={`274,86 278,86 276,${74 - flick * 2}`}
              fill="#fff3d6"
              opacity="0.85"
              style={{ filter: "drop-shadow(0 0 3px #ffe9b0)" }}
            />
            <text x="252" y="80" fontSize="5.5" fill="#ffb84d" fontFamily="monospace">
              FLARING
            </text>
          </g>
        )}
        <circle
          cx="276"
          cy="84"
          r="1.2"
          fill="#ff5a5a"
          opacity={Math.sin(t * 3.6) > 0 ? 0.95 : 0.15}
          style={{ filter: "drop-shadow(0 0 3px #ff5a5a)" }}
        />
      </g>

      {/* fence line */}
      <g stroke="#26303f" strokeWidth="0.8">
        {Array.from({ length: 15 }, (_, i) => (
          <line key={i} x1={i * 20 + 6} y1={GROUND} x2={i * 20 + 6} y2={GROUND - 5} />
        ))}
        <line x1="0" y1={GROUND - 5} x2="300" y2={GROUND - 5} strokeWidth="0.6" />
      </g>
    </svg>
  );
}

// ------------------------------------------------------------------
// ConstructionLot — what occupies the pad side of the yard before the
// rocketry division opens: a graded empty lot, survey stakes, and the
// progress bar toward proving out the plant.
// ------------------------------------------------------------------

function ConstructionLot({ progress }: { progress: number }) {
  const p = Math.min(1, progress);
  return (
    <svg
      viewBox="0 0 300 200"
      className="mx-auto block h-52 w-auto select-none sm:h-64 lg:h-72"
      role="img"
      aria-label="Future launch complex site"
    >
      <rect x="0" y="170" width="300" height="30" fill="#0e1624" />
      {/* graded dirt lot */}
      <polygon points="60,170 240,170 225,140 75,140" fill="#1a2129" />
      <polygon points="75,140 225,140 222,136 78,136" fill="#232c38" />
      {/* survey stakes with flags */}
      {[90, 150, 210].map((sx, i) => (
        <g key={sx}>
          <line x1={sx} y1={140 + (i % 2) * 6} x2={sx} y2={126 + (i % 2) * 6} stroke="#5a5460" strokeWidth="1.2" />
          <polygon
            points={`${sx},${126 + (i % 2) * 6} ${sx + 7},${128.5 + (i % 2) * 6} ${sx},${131 + (i % 2) * 6}`}
            fill="#ff8a3d"
            opacity="0.85"
          />
        </g>
      ))}
      {/* stakes string lines */}
      <line x1="90" y1="128" x2="150" y2="132" stroke="#5a5460" strokeWidth="0.5" strokeDasharray="2 2" opacity="0.6" />
      <line x1="150" y1="132" x2="210" y2="128" stroke="#5a5460" strokeWidth="0.5" strokeDasharray="2 2" opacity="0.6" />
      {/* dirt piles */}
      <ellipse cx="118" cy="152" rx="12" ry="4" fill="#232c38" />
      <ellipse cx="190" cy="158" rx="9" ry="3" fill="#232c38" />
      {/* progress readout */}
      <text x="150" y="60" fontSize="7" fill="#9fb4d8" fontFamily="monospace" textAnchor="middle">
        FUTURE LAUNCH COMPLEX
      </text>
      <text x="150" y="72" fontSize="6" fill="#5a7396" fontFamily="monospace" textAnchor="middle">
        prove the plant — {Math.round(p * 100)}% of {fmt(ROCKETRY_UNLOCK_LIFETIME_T)} t lifetime
      </text>
      <rect x="90" y="80" width="120" height="5" rx="2" fill="#1b2635" />
      <rect x="90" y="80" width={120 * p} height="5" rx="2" fill="#008cff" opacity="0.85" />
    </svg>
  );
}

function LaunchPad({
  tier,
  active,
  progress,
  missionName,
}: {
  tier: number;
  active: boolean;
  progress: number;
  missionName: string | null;
}) {
  const cfg = PAD_TIER_CFG[Math.min(tier, PAD_TIER_CFG.length - 1)];
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last > 50) {
        last = now;
        setT(now / 1000);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const GROUND = 172;
  const X = 150;
  const TAIL = 166;
  const HOLD = 0.08;
  const p = Math.min(1, Math.max(0, progress));
  const throttle = active ? Math.min(1, Math.max(0, (p - 0.03) / 0.07)) : 0;
  const liftoffP = HOLD + 0.05;
  const a = Math.max(0, Math.min(1, (p - liftoffP) / (1 - liftoffP)));
  const climb = Math.pow(a, 1.7);
  const dy = climb * (TAIL + cfg.h + 60);
  const ascending = active && p > liftoffP;
  const smokeQ = Math.min(1, climb / 0.3);
  const spread = smokeQ >= 1 ? 1.35 : 1;
  const flick = padNoise(Math.floor(t * 13));
  const flick2 = padNoise(Math.floor(t * 13) + 40);
  const flameLen = throttle * (9 + cfg.w * 0.6 + flick * 5);
  const flameW = cfg.w * 0.42 + throttle * 1.6;
  const vent = !ascending ? 0.35 + 0.25 * Math.sin(t * 2.1) : 0;
  const stars = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        x: 8 + padNoise(i * 3 + 1) * 284,
        y: 5 + padNoise(i * 3 + 2) * 58,
        ph: padNoise(i * 3 + 3) * 6.28,
      })),
    []
  );
  const smokePuffs = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        seed: padNoise(i * 7 + 11),
        seed2: padNoise(i * 7 + 12),
      })),
    []
  );

  const boosterH = Math.round(cfg.h * 0.55);
  const boosterW = Math.max(3.5, cfg.w * 0.42);
  const boosterOff = cfg.w / 2 + boosterW / 2 + 1.2;
  const showArms = tier >= 1 && !ascending;
  const strongbackAngle = ascending ? -60 : -16;

  return (
    <svg
      viewBox="0 0 300 200"
      className="mx-auto block h-52 w-auto select-none sm:h-64 lg:h-72"
      role="img"
      aria-label="Launch complex"
    >
      <defs>
        <radialGradient id="padFlameGlow">
          <stop offset="0%" stopColor={cfg.flame} stopOpacity="0.55" />
          <stop offset="100%" stopColor={cfg.flame} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* sky */}
      <rect x="0" y="0" width="300" height={GROUND} fill="#0a1220" />
      {stars.map((st, i) => (
        <circle
          key={i}
          cx={st.x}
          cy={st.y}
          r={0.7}
          fill="#cdd8ea"
          opacity={0.15 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.6 + st.ph))}
        />
      ))}
      {/* hills + ground */}
      <polygon points="0,172 40,158 90,166 150,155 210,164 260,158 300,166 300,172" fill="#101c2c" />
      <rect x="0" y={GROUND} width="300" height="28" fill="#131a26" />

      {/* crawlerway (tier 6+) */}
      {tier >= 6 && (
        <g>
          <rect x="0" y="177" width="92" height="9" rx="2" fill="#1c2331" />
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x={6 + i * 11} y="181" width="6" height="1.4" fill="#2b3446" />
          ))}
        </g>
      )}

      {/* concrete apron */}
      {tier >= 1 && <rect x="112" y="169" width="80" height="3.5" fill="#232b3a" />}

      {/* lightning masts (tier 5+) */}
      {tier >= 5 && (
        <g stroke="#3a455a" strokeWidth="1">
          {[102, 200].map((mx) => (
            <g key={mx}>
              <line x1={mx} y1={GROUND} x2={mx} y2="34" />
              <line x1={mx - 2} y1={GROUND} x2={mx} y2="60" strokeWidth="0.6" />
              <line x1={mx + 2} y1={GROUND} x2={mx} y2="60" strokeWidth="0.6" />
              <circle
                cx={mx}
                cy="32"
                r="1.4"
                fill="#ff5a5a"
                opacity={Math.sin(t * 3.4 + mx) > 0.2 ? 0.95 : 0.15}
                style={{ filter: "drop-shadow(0 0 3px #ff5a5a)" }}
              />
            </g>
          ))}
        </g>
      )}

      {/* propellant farm (tier 2+) */}
      {tier >= 2 && (
        <g>
          <circle cx="42" cy="158" r="7" fill="#dfe6ee" opacity="0.9" />
          <circle cx="40" cy="156" r="2" fill="#ffffff" opacity="0.5" />
          <circle cx="60" cy="158" r="7" fill="#cfd8e4" opacity="0.9" />
          <rect x="35" y="165" width="32" height="2.5" fill="#1e2634" />
          <path
            d="M66 161 L 138 169 L 150 162"
            fill="none"
            stroke="#3a4c8a"
            strokeWidth="1.4"
            strokeDasharray="3 2.5"
            strokeDashoffset={-(t * 9) % 5.5}
            opacity="0.8"
          />
        </g>
      )}

      {/* pad mount + flame trench */}
      <rect x="142" y="168" width="16" height="6" fill="#232b3a" />
      <rect x="138" y="172" width="24" height="11" fill="#1c2532" />
      <rect x="142" y="174" width="16" height="8" fill="#0a0f18" />
      {tier >= 3 && (
        <g stroke="#242e40" strokeWidth="0.8">
          <line x1="142" y1="176" x2="158" y2="176" />
          <line x1="142" y1="179" x2="158" y2="179" />
        </g>
      )}

      {/* umbilical / service towers */}
      {tier >= 1 && (
        <g>
          <rect x="121" y={178 - (tier >= 4 ? 96 : 62)} width="6" height={(tier >= 4 ? 96 : 62) - 6} fill="#2a3242" />
          {Array.from({ length: tier >= 4 ? 9 : 6 }, (_, i) => {
            const y0 = 172 - i * (tier >= 4 ? 10 : 9);
            return (
              <g key={i} stroke="#38435a" strokeWidth="0.7">
                <line x1="121" y1={y0} x2="127" y2={y0 - 9} />
                <line x1="127" y1={y0} x2="121" y2={y0 - 9} />
              </g>
            );
          })}
          <circle
            cx="124"
            cy={176 - (tier >= 4 ? 96 : 62)}
            r="1.6"
            fill="#ff5a5a"
            opacity={Math.sin(t * 3.2) > 0 ? 1 : 0.12}
            style={{ filter: "drop-shadow(0 0 3px #ff5a5a)" }}
          />
          {showArms && (
            <g fill="#3a4456">
              <rect x="127" y={TAIL - cfg.h * 0.45} width={X - cfg.w / 2 - 127} height="2.4" />
              <rect x="127" y={TAIL - cfg.h * 0.78} width={X - cfg.w / 2 - 127} height="2.4" />
            </g>
          )}
          {/* crane (tier 4+) */}
          {tier >= 4 && (
            <g stroke="#42506a" strokeWidth="1.4">
              <line x1="121" y1="86" x2="121" y2="80" />
              <line x1="121" y1="80" x2="138" y2="80" />
              <line x1="121" y1="86" x2="134" y2="80" strokeWidth="0.8" />
              <line x1="138" y1="80" x2="138" y2={86 + Math.sin(t * 0.6) * 2} strokeWidth="0.6" />
              <rect x="136.5" y={86 + Math.sin(t * 0.6) * 2} width="3" height="3" fill="#42506a" stroke="none" />
            </g>
          )}
        </g>
      )}

      {/* strongback (tier 3+) — reclines away at liftoff */}
      {tier >= 3 && (
        <g transform={`rotate(${strongbackAngle} 158 172)`}>
          <rect x="156" y={172 - cfg.h * 0.62} width="3" height={cfg.h * 0.62} fill="#2e3648" />
          <rect x="155" y={TAIL - cfg.h * 0.55} width="5" height="2" fill="#3a4456" opacity={ascending ? 0 : 1} />
        </g>
      )}

      {/* service structure (tier 7+) */}
      {tier >= 7 && (
        <g>
          <rect x="196" y="54" width="7" height="118" fill="#2a3242" />
          {Array.from({ length: 11 }, (_, i) => (
            <g key={i} stroke="#38435a" strokeWidth="0.7">
              <line x1="196" y1={170 - i * 10.5} x2="203" y2={170 - i * 10.5 - 10} />
              <line x1="203" y1={170 - i * 10.5} x2="196" y2={170 - i * 10.5 - 10} />
            </g>
          ))}
          {[70, 100, 130].map((wy) => (
            <rect key={wy} x="197.5" y={wy} width="4" height="3" fill="#ffd98a" opacity={0.25 + 0.2 * Math.sin(t * 2 + wy)} style={{ filter: "drop-shadow(0 0 2px #ffd98a)" }} />
          ))}
          <circle cx="199.5" cy="52" r="1.6" fill="#ff5a5a" opacity={Math.sin(t * 3.2 + 2) > 0 ? 1 : 0.12} style={{ filter: "drop-shadow(0 0 3px #ff5a5a)" }} />
        </g>
      )}

      {/* floodlights (tier 2+) */}
      {tier >= 2 && (
        <g>
          <polygon points="120,168 142,120 158,120" fill="#ffe9b0" opacity={0.05 + 0.02 * flick2} />
          <polygon points="186,168 142,118 160,118" fill="#ffe9b0" opacity={0.04 + 0.02 * flick} />
          <rect x="118.5" y="164" width="3" height="5" fill="#3a4456" />
          <rect x="184.5" y="164" width="3" height="5" fill="#3a4456" />
        </g>
      )}

      {/* deluge water spray at ignition */}
      {active && throttle > 0.1 && !ascending && (
        <g fill="#bfe6ff" opacity={0.5 * throttle}>
          <ellipse cx={138 + flick * 3} cy="168" rx={7 * throttle} ry={2.5 * throttle + 1} />
          <ellipse cx={162 - flick2 * 3} cy="168" rx={7 * throttle} ry={2.5 * throttle + 1} />
        </g>
      )}

      {/* smoke — follows the base early, then lingers and spreads at the pad */}
      {active && throttle > 0.25 && (
        <g>
          {smokePuffs.map((pu, i) => {
            const cx =
              X +
              (pu.seed - 0.5) * 36 * spread +
              Math.sin(t * (1.1 + pu.seed2) + i * 2.2) * 5;
            const cy = Math.min(168, TAIL + 4 - dy * 0.55) - pu.seed2 * 5;
            const rx = (6 + pu.seed * 9) * (0.5 + smokeQ * 0.9) * spread;
            const ry = rx * (0.42 + pu.seed2 * 0.25);
            return (
              <ellipse
                key={i}
                cx={cx}
                cy={cy}
                rx={rx}
                ry={ry}
                fill="#aab4c2"
                opacity={Math.max(0, throttle * (0.22 + pu.seed2 * 0.2) * (1.25 - smokeQ * 0.5))}
              />
            );
          })}
        </g>
      )}

      {/* flame glow lighting the pad */}
      {active && throttle > 0.05 && (
        <ellipse
          cx={X}
          cy={TAIL - dy + 8}
          rx={26 * throttle + 10}
          ry={16 * throttle + 6}
          fill="url(#padFlameGlow)"
          opacity={0.5 + flick * 0.3}
        />
      )}

      {/* ------- the vehicle ------- */}
      <g transform={`translate(${X} ${TAIL - dy})`}>
        {/* main engine plume */}
        {active && ascending && flameLen > 1 && (
          <g>
            <polygon
              points={`${-flameW},2 ${flameW},2 0,${2 + flameLen}`}
              fill={cfg.flame}
              opacity={0.55 + flick * 0.2}
              style={{ filter: `drop-shadow(0 0 5px ${cfg.flame})` }}
            />
            <polygon
              points={`${-flameW * 0.5},2 ${flameW * 0.5},2 0,${2 + flameLen * 0.62}`}
              fill="#fff3d6"
              opacity={0.8}
              style={{ filter: "drop-shadow(0 0 3px #ffe9b0)" }}
            />
          </g>
        )}
        {/* core */}
        <polygon
          points={`${-cfg.w / 2},${-cfg.h} 0,${-cfg.h - cfg.w * 1.25} ${cfg.w / 2},${-cfg.h}`}
          fill={cfg.nose}
        />
        <rect x={-cfg.w / 2} y={-cfg.h} width={cfg.w} height={cfg.h} rx="1" fill={cfg.body} />
        <rect x={-cfg.w / 2} y={-cfg.h} width={cfg.w * 0.28} height={cfg.h} fill="#ffffff" opacity="0.22" />
        {tier >= 2 && (
          <rect x={-cfg.w / 2} y={-cfg.h * 0.42} width={cfg.w} height={cfg.h * 0.06} fill="#39424f" />
        )}
        {tier >= 4 && (
          <rect x={-cfg.w / 2 + 0.6} y={-cfg.h + 3} width={cfg.w * 0.4} height={cfg.h * 0.1} fill="#2c3542" rx="0.6" />
        )}
        {tier >= 7 && (
          <rect
            x={-cfg.w / 2}
            y={-cfg.h * 0.72}
            width={cfg.w}
            height={cfg.h * 0.05}
            fill="#c9a4ff"
            opacity={0.5 + 0.3 * Math.sin(t * 5)}
            style={{ filter: "drop-shadow(0 0 3px #c9a4ff)" }}
          />
        )}
        {/* nozzle */}
        <polygon
          points={`${-cfg.w * 0.22},0 ${cfg.w * 0.22},0 ${cfg.w * 0.34},2.6 ${-cfg.w * 0.34},2.6`}
          fill="#39424f"
        />
        {/* side boosters */}
        {cfg.boosters > 0 &&
          [-1, 1].map((side) => (
            <g key={side} transform={`translate(${side * boosterOff} 0)`}>
              {active && ascending && flameLen > 1 && (
                <polygon
                  points={`${-flameW * 0.5},2 ${flameW * 0.5},2 0,${2 + flameLen * 0.8}`}
                  fill={cfg.flame}
                  opacity={0.45 + flick2 * 0.25}
                  style={{ filter: `drop-shadow(0 0 4px ${cfg.flame})` }}
                />
              )}
              <polygon
                points={`${-boosterW / 2},${-boosterH} 0,${-boosterH - boosterW * 1.1} ${boosterW / 2},${-boosterH}`}
                fill="#c9c4b6"
              />
              <rect x={-boosterW / 2} y={-boosterH} width={boosterW} height={boosterH} rx="0.8" fill={cfg.body} opacity="0.92" />
              <polygon
                points={`${-boosterW * 0.22},0 ${boosterW * 0.22},0 ${boosterW * 0.32},2.2 ${-boosterW * 0.32},2.2`}
                fill="#39424f"
              />
            </g>
          ))}
        {/* cryo vapor venting while on the pad */}
        {vent > 0 && (
          <g fill="#e8f2ff">
            <ellipse
              cx={cfg.w / 2 + 2 + Math.sin(t * 2.1) * 1.5}
              cy={-cfg.h * 0.9}
              rx={2.2 + Math.sin(t * 2.1) * 0.7}
              ry={1.2}
              opacity={vent * 0.5}
            />
            <ellipse
              cx={cfg.w / 2 + 4.5 + Math.sin(t * 2.1 + 1) * 2}
              cy={-cfg.h * 0.9 - 1.5}
              rx={3 + Math.sin(t * 1.7) * 1}
              ry={1.6}
              opacity={vent * 0.3}
            />
          </g>
        )}
      </g>

      {/* labels */}
      {tier >= 1 && (
        <text x="124" y="196" fontSize="4.5" fill="#5a6a86" textAnchor="middle" fontFamily="monospace">
          LC-{tier + 1}A
        </text>
      )}
      {active && missionName && (
        <text x="8" y="12" fontSize="6.5" fill="#9fb4d8" fontFamily="monospace">
          {missionName} · {Math.round(p * 100)}%
        </text>
      )}
    </svg>
  );
}

// ------------------------------------------------------------------
// PumpButton — tactile clicker control. A nodding pumpjack rocks
// continuously (faster once the autoloader is rigged), kicks hard on
// each click, and floating "+t" pickups drift up like a proper idle
// game. Neon-lit to match the launch complex.
// ------------------------------------------------------------------

function PumpButton({
  clickT,
  auto,
  onPump,
}: {
  clickT: number;
  auto: boolean;
  onPump: () => void;
}) {
  const [t, setT] = useState(0);
  const [pops, setPops] = useState<{ id: number; x: number; val: number }[]>([]);
  const [lastClick, setLastClick] = useState(-10);
  const idRef = useRef(0);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last > 50) {
        last = now;
        setT(now / 1000);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleClick = () => {
    onPump();
    setLastClick(t);
    const id = ++idRef.current;
    setPops((ps) => [...ps.slice(-7), { id, x: 22 + padNoise(id * 5.5) * 56, val: clickT }]);
    setTimeout(() => setPops((ps) => ps.filter((p) => p.id !== id)), 950);
  };

  // walking-beam rock: steady sway, faster with the autoloader, plus a
  // hard kick that decays after every manual click
  const sinceClick = t - lastClick;
  const kick = sinceClick < 0.9 ? (1 - sinceClick / 0.9) * 12 : 0;
  const beamAmp = (auto ? 7 : 3.5) + kick;
  const beamSpeed = auto ? 2.6 : 1.1;
  const beamAngle = Math.sin(t * beamSpeed) * beamAmp;
  const crankAngle = (t * beamSpeed * 57.3 * 2) % 360;
  const pressed = sinceClick < 0.25;

  return (
    <button
      onClick={handleClick}
      className="group relative overflow-hidden rounded-xl border border-primary/40 bg-gradient-to-b from-primary/15 to-primary/5 px-4 py-4 text-left transition-all hover:border-primary/60 hover:from-primary/20 active:border-primary"
    >
      <style>{`@keyframes pumpFloatUp { 0% { transform: translateY(0); opacity: 0 } 12% { opacity: 1 } 100% { transform: translateY(-52px); opacity: 0 } }`}</style>

      {/* floating pickups */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {pops.map((p) => (
          <span
            key={p.id}
            className="absolute bottom-3 font-mono text-sm font-bold text-primary"
            style={{
              left: `${p.x}%`,
              animation: "pumpFloatUp 0.95s ease-out forwards",
              textShadow: "0 0 8px rgba(0,140,255,0.8)",
            }}
          >
            +{fmt(p.val)} t
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="aether-eyebrow text-primary flex items-center gap-1.5">
            <Fuel className="size-3" /> Fueling pump
          </div>
          <div className="mt-1 text-xl font-semibold tracking-tight">
            Pump {fmt(clickT)} t
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {auto ? "Autoloader running — tap to surge the pumps" : "Click to stroke the pump — umbilical feeds whatever the stack drinks"}
          </div>
        </div>

        {/* pumpjack */}
        <svg
          viewBox="0 0 96 72"
          className={cn(
            "h-16 w-24 shrink-0 transition-transform duration-100",
            pressed && "scale-[0.93]"
          )}
          aria-hidden
        >
          {/* ground + wellhead */}
          <rect x="4" y="64" width="88" height="4" rx="1.5" fill="#1c2532" />
          <rect x="70" y="52" width="8" height="12" fill="#26303f" />
          {/* A-frame */}
          <polygon points="38,64 48,64 45,26 41,26" fill="#2e3a4e" />
          {/* crank counterweight spinning at the left */}
          <g transform={`rotate(${crankAngle} 20 46)`}>
            <circle cx="20" cy="46" r="7" fill="#33445c" />
            <circle cx="20" cy="40" r="2.6" fill="#4a6076" />
          </g>
          {/* walking beam pivoting on the tower */}
          <g transform={`rotate(${beamAngle} 43 24)`}>
            <rect x="16" y="21" width="56" height="5" rx="2" fill="#3f5471" />
            {/* horsehead */}
            <path d="M66 19 q8 1 7 10 l-6 2 z" fill="#4a6076" />
            {/* polish rod to the wellhead */}
            <line x1="71" y1="29" x2="71" y2="52" stroke="#5a7699" strokeWidth="1.6" />
          </g>
          {/* neon fuel droplet pulsing at the wellhead */}
          <circle
            cx="74"
            cy="56"
            r={2 + Math.max(0, beamAngle) * 0.18}
            fill="#4db8ff"
            opacity={0.5 + 0.4 * Math.sin(t * beamSpeed + 1)}
            style={{ filter: "drop-shadow(0 0 4px #008cff)" }}
          />
        </svg>
      </div>
    </button>
  );
}

// ------------------------------------------------------------------
// TankGauge — storage fill level + expansion. Capacity is the hard
// ceiling of the whole economy: you can't fuel what you can't store.
// ------------------------------------------------------------------

function TankGauge({
  state,
  onExpand,
}: {
  state: GameState;
  onExpand: () => void;
}) {
  const cap = tankCapacity(state);
  const fill = Math.min(1, state.propT / cap);
  const cost = tankUpgradeCost(state);
  const afford = state.propT >= cost;
  const full = state.propT >= cap * 0.999;
  return (
    <div
      className={cn(
        "rounded-lg border p-2.5 transition-colors",
        full ? "border-aether-warning/50 bg-aether-warning/5" : "border-border bg-card"
      )}
    >
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-muted-foreground">
          Tank farm · lv {state.plant.tankLvl}
        </span>
        <span className={cn("font-mono", full ? "text-aether-warning" : "text-foreground/80")}>
          {fmt(state.propT)} / {fmt(cap)} t{full ? " — FULL" : ""}
        </span>
      </div>
      <div className="mt-1.5 h-2 rounded-full bg-muted overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-200",
            full ? "bg-aether-warning" : "bg-primary"
          )}
          style={{ width: `${fill * 100}%` }}
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground">
          {full
            ? "Production is being flared off — expand storage."
            : "Storage pressure-rated, vessel density bonuses apply."}
        </span>
        <button
          onClick={onExpand}
          disabled={!afford}
          className={cn(
            "shrink-0 rounded-md border px-2 py-1 text-[10px] transition-colors",
            afford
              ? "border-primary/40 bg-primary/10 hover:bg-primary/20"
              : "border-border bg-muted/40 text-muted-foreground cursor-not-allowed"
          )}
        >
          Expand — {fmt(cost)} t
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// PlantSection — the refinery. One card per propellant family with
// its real industrial chemistry, and three interdependent upgrade
// tracks: reactors (rate), transfer pumps (throughput cap), pressure
// vessels (density + storage).
// ------------------------------------------------------------------

function PlantSection({
  state,
  onBuy,
}: {
  state: GameState;
  onBuy: (family: Family, track: "r" | "p" | "v") => void;
}) {
  return (
    <div className="mt-2 flex flex-col gap-2">
      {PLANT_LINES.map((line) => {
        const unlocked = plantLineUnlocked(state, line);
        const ls = lineOf(state, line.family);
        if (!unlocked) {
          const gate = line.needsTech
            ? RESEARCH.find((r) => r.id === line.needsTech)
            : null;
          return (
            <div
              key={line.family}
              className="rounded-lg border border-border/60 bg-card/60 p-3 opacity-60"
            >
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Lock className="size-3.5" />
                <span className="font-medium">{line.name}</span>
                <span className="ml-auto text-[10px]">
                  {gate ? `Requires ${gate.name}` : "Locked"}
                </span>
              </div>
            </div>
          );
        }

        const er = effReactors(ls);
        const mult = plantMult(ls);
        const pumpLimited = ls.r > ls.p + PLANT_PUMP_MARGIN;

        const tracks: {
          key: "r" | "p" | "v";
          label: string;
          lvl: number;
          max: number;
          hint: string;
        }[] = [
          {
            key: "r",
            label: "Reactors",
            lvl: ls.r,
            max: PLANT_REACTOR_MAX,
            hint: `+${Math.round((PLANT_REACTOR_MULT - 1) * 100)}% rate each`,
          },
          {
            key: "p",
            label: "Transfer pumps",
            lvl: ls.p,
            max: PLANT_PUMP_MAX,
            hint: `feeds ${ls.p + PLANT_PUMP_MARGIN} reactor lvls`,
          },
          {
            key: "v",
            label: "Pressure vessels",
            lvl: ls.v,
            max: PLANT_VESSEL_MAX,
            hint: `+${Math.round((PLANT_VESSEL_MULT - 1) * 100)}% rate, +${Math.round(VESSEL_CAP_BONUS * 100)}% storage`,
          },
        ];

        return (
          <div
            key={line.family}
            className={cn("rounded-lg border p-3", FAMILY_BG[line.family])}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <Flame className={cn("size-3.5", FAMILY_COLORS[line.family])} />
                {line.name}
              </span>
              <span className="font-mono text-[11px] text-foreground/80">
                ×{mult.toFixed(2)}
              </span>
            </div>
            <div className="mt-1 font-mono text-[10px] text-primary/90">
              {line.equation}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-foreground/70">
              {line.process}
            </p>
            <p className="mt-1 text-[10px] text-muted-foreground">
              <span className="text-foreground/60">Feedstock:</span>{" "}
              {line.feedstock}.{" "}
              <span className="text-foreground/60">Bottleneck:</span>{" "}
              {line.limiting}
            </p>

            {pumpLimited && (
              <p className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-aether-warning">
                <Zap className="size-3" />
                Pump-limited — {ls.r - er} reactor lvl{ls.r - er > 1 ? "s" : ""} stalled
                behind transfer throughput
              </p>
            )}

            <div className="mt-2 flex flex-col gap-1.5">
              {tracks.map((tr) => {
                const cost = plantUpgradeCost(line, tr.key, tr.lvl);
                const maxed = tr.lvl >= tr.max;
                const afford = state.propT >= cost;
                return (
                  <div
                    key={tr.key}
                    className="flex items-center gap-2 text-[11px]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-foreground/85">{tr.label}</span>
                        <span className="text-[10px] text-muted-foreground">
                          lv {tr.lvl}/{tr.max}
                        </span>
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {tr.hint}
                      </div>
                    </div>
                    <button
                      onClick={() => onBuy(line.family, tr.key)}
                      disabled={maxed || !afford}
                      className={cn(
                        "shrink-0 rounded-md border px-2 py-1 text-[10px] transition-colors",
                        !maxed && afford
                          ? "border-primary/40 bg-primary/10 hover:bg-primary/20"
                          : "border-border bg-muted/40 text-muted-foreground cursor-not-allowed"
                      )}
                    >
                      {maxed ? "MAX" : `+1 — ${fmt(cost)} t`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function StatChip({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: typeof Fuel;
  label: string;
  value: string;
  sub: string;
  accent?: boolean;
}) {
  return (
    <div
      className="flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5"
      title={label}
    >
      <Icon
        className={cn(
          "size-3.5",
          accent ? "text-aether-success" : "text-primary"
        )}
      />
      <div className="leading-tight">
        <div className="text-sm font-semibold tabular-nums">{value}</div>
        <div className="text-[10px] text-muted-foreground">{sub}</div>
      </div>
    </div>
  );
}

function EngineCard({
  def,
  state,
  expanded,
  onToggle,
  onBuy,
}: {
  def: EngineDef;
  state: GameState;
  expanded: boolean;
  onToggle: () => void;
  onBuy: (id: string, n: number) => void;
}) {
  const owned = state.engines[def.id] ?? 0;
  const unlocked = engineUnlocked(def, state.research, state.nextMission);
  const gate = RESEARCH.find((r) => r.unlocksEngine === def.id);

  if (!unlocked) {
    return (
      <div className="rounded-lg border border-border/60 bg-card/60 p-3 opacity-60">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Lock className="size-3.5" />
          <span className="font-medium">
            {def.tier <= 2 ? def.name : "Unknown engine"}
          </span>
          <span className="ml-auto text-[10px]">
            {gate
              ? `Requires ${gate.name}`
              : def.needsStage
                ? `Requires ${MISSIONS[def.needsStage]?.stageLabel}`
                : "Locked"}
          </span>
        </div>
      </div>
    );
  }

  const rate = def.baseRateTps * mults(state, def.family);
  const cost1 = engineCost(def, owned, 1);
  const cost10 = engineCost(def, owned, 10);
  const afford1 = state.propT >= cost1;
  const afford10 = state.propT >= cost10;

  return (
    <div
      className={cn(
        "rounded-lg border p-3 transition-colors",
        FAMILY_BG[def.family]
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Flame className={cn("size-4 shrink-0", FAMILY_COLORS[def.family])} />
            <span className="truncate text-sm font-medium">{def.name}</span>
            <span className="text-[10px] text-muted-foreground">×{owned}</span>
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {fmt(rate)} t/s each · Isp {def.ispVac} s · {def.cycle}
          </div>
        </div>
        <button
          onClick={onToggle}
          className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground"
          title="Specs"
        >
          {expanded ? (
            <ChevronUp className="size-4" />
          ) : (
            <ChevronDown className="size-4" />
          )}
        </button>
      </div>

      <div className="mt-2 flex gap-2">
        <button
          onClick={() => onBuy(def.id, 1)}
          disabled={!afford1}
          className={cn(
            "flex-1 rounded-md border px-2 py-1.5 text-xs transition-colors",
            afford1
              ? "border-primary/40 bg-primary/10 hover:bg-primary/20"
              : "border-border bg-muted/40 text-muted-foreground cursor-not-allowed"
          )}
        >
          +1 — {fmt(cost1)} t
        </button>
        <button
          onClick={() => onBuy(def.id, 10)}
          disabled={!afford10}
          className={cn(
            "flex-1 rounded-md border px-2 py-1.5 text-xs transition-colors",
            afford10
              ? "border-primary/40 bg-primary/10 hover:bg-primary/20"
              : "border-border bg-muted/40 text-muted-foreground cursor-not-allowed"
          )}
        >
          +10 — {fmt(cost10)} t
        </button>
      </div>

      {expanded && (
        <div className="mt-3 rounded-md bg-black/20 p-2.5 text-[11px]">
          <div className="text-muted-foreground">{def.real}</div>
          <div className="mt-1.5 grid grid-cols-3 gap-x-2 gap-y-1 font-mono">
            <span>Isp SL: {def.ispSl ?? "—"}s</span>
            <span>Isp vac: {def.ispVac}s</span>
            <span>Thrust: {def.thrustKn} kN</span>
            <span>pc: {def.chamberMpa ?? "—"} MPa</span>
            <span>
              O/F: {def.mixtureRatio ? `${def.mixtureRatio}:1` : "—"}
            </span>
            <span>
              Throttle:{" "}
              {def.throttlePct ? `${def.throttlePct}%` : "none"}
            </span>
          </div>
          <p className="mt-2 leading-relaxed text-foreground/75">{def.blurb}</p>
        </div>
      )}
    </div>
  );
}

const FAMILY_LABELS: { id: Family; label: string }[] = [
  { id: "solid", label: "Solid" },
  { id: "kerolox", label: "Kerolox" },
  { id: "hydrolox", label: "Hydrolox" },
  { id: "methalox", label: "Methalox" },
  { id: "hypergolic", label: "Hypergolic" },
  { id: "nuclear", label: "NTR" },
];

function FamilyMults({ state }: { state: GameState }) {
  const rows = FAMILY_LABELS.map((f) => ({
    ...f,
    m: mults(state, f.id),
  })).filter((r) => r.m > 1.001);
  if (!rows.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {rows.map((r) => (
        <span
          key={r.id}
          className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-mono"
        >
          <span className={FAMILY_COLORS[r.id]}>{r.label}</span>{" "}
          <span className="text-muted-foreground">×{r.m.toFixed(2)}</span>
        </span>
      ))}
    </div>
  );
}

function CryoScale() {
  const rows = [
    { label: "Ambient storable (RP-1, NTO, solids)", k: 293, color: "#f3be68" },
    { label: "Liquid methane", k: 112, color: "#55d6a5" },
    { label: "Liquid oxygen", k: 90, color: "#61d5ff" },
    { label: "Liquid nitrogen (ref)", k: 77, color: "#7398ff" },
    { label: "Liquid hydrogen", k: 20, color: "#c9a4ff" },
  ];
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex items-center gap-1.5 text-sm font-medium">
        <Thermometer className="size-4 text-aether-ice" />
        How cold is cryogenic?
      </div>
      <div className="mt-2 flex flex-col gap-1.5">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center gap-2 text-[11px]">
            <span className="w-40 shrink-0 text-muted-foreground">
              {r.label}
            </span>
            <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${(r.k / 300) * 100}%`,
                  background: r.color,
                }}
              />
            </div>
            <span className="w-16 text-right font-mono">
              {r.k} K
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground flex items-start gap-1.5">
        <Info className="mt-0.5 size-3 shrink-0" />
        Boiling points at ~1 atm. Every kelvin closer to zero means more
        insulation, boiloff, embrittlement risk, and pre-launch chill-down —
        LH2 at 20 K is why hydrolox is a specialist&apos;s fuel.
      </p>
    </div>
  );
}
