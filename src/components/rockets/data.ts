// ------------------------------------------------------------------
// Rocket Lab Works — game data. All engineering figures are real-world
// (approximate public values) so playing teaches actual rocket science.
// ------------------------------------------------------------------

export type Family =
  | "solid"
  | "kerolox"
  | "hydrolox"
  | "methalox"
  | "hypergolic"
  | "nuclear";

export const FAMILY_COLORS: Record<Family, string> = {
  solid: "text-amber-400",
  kerolox: "text-orange-400",
  hydrolox: "text-cyan-300",
  methalox: "text-emerald-400",
  hypergolic: "text-pink-400",
  nuclear: "text-violet-400",
};

export const FAMILY_BG: Record<Family, string> = {
  solid: "bg-amber-400/10 border-amber-400/25",
  kerolox: "bg-orange-400/10 border-orange-400/25",
  hydrolox: "bg-cyan-400/10 border-cyan-400/25",
  methalox: "bg-emerald-400/10 border-emerald-400/25",
  hypergolic: "bg-pink-400/10 border-pink-400/25",
  nuclear: "bg-violet-400/10 border-violet-400/25",
};

export interface Propellant {
  id: string;
  name: string;
  formula: string;
  family: Family | "oxidizer" | "storable";
  boilingK: number | null; // boiling point @ ~1 atm, K (null = ambient storable)
  handlingK: string; // practical storage/loading temperature
  densityKgM3: number | null;
  role: "fuel" | "oxidizer" | "monopropellant" | "solid grain";
  notes: string;
}

export const PROPELLANTS: Propellant[] = [
  {
    id: "lox",
    name: "Liquid Oxygen (LOX)",
    formula: "O₂(l)",
    family: "oxidizer",
    boilingK: 90,
    handlingK: "~90 K (−183 °C); sub-cooled to ~66 K on Falcon 9",
    densityKgM3: 1141,
    role: "oxidizer",
    notes:
      "The near-universal oxidizer: cheap, dense, high-performance and non-toxic. Cryogenic, so it boils off continuously — vehicles are topped off until just before launch. Falcon 9 chills it below its freezing point ('densified') to pack more mass into the same tank.",
  },
  {
    id: "rp1",
    name: "RP-1 Kerosene",
    formula: "≈ C₁₂H₂₆ (refined)",
    family: "kerolox",
    boilingK: null,
    handlingK: "Ambient; sub-cooled to ~−7 °C on Falcon 9",
    densityKgM3: 810,
    role: "fuel",
    notes:
      "Rocket-grade kerosene: tightly controlled sulfur and alkene content so it won't coke up the regenerative cooling channels. Room-temperature storable, dense, cheap — but the lowest specific impulse of the liquid families (~330–353 s).",
  },
  {
    id: "lh2",
    name: "Liquid Hydrogen (LH2)",
    formula: "H₂(l)",
    family: "hydrolox",
    boilingK: 20,
    handlingK: "~20 K (−253 °C), 7 K above absolute zero territory",
    densityKgM3: 71,
    role: "fuel",
    notes:
      "The coldest common rocket propellant and the hardest to keep: 20 K boiling point, tiny molecules that leak through anything, and only 71 kg/m³ so tanks are enormous. The payoff is the best chemical Isp (~450 s) — hydrolox owns upper stages.",
  },
  {
    id: "lch4",
    name: "Liquid Methane (LCH4)",
    formula: "CH₄(l)",
    family: "methalox",
    boilingK: 112,
    handlingK: "~112 K (−161 °C), sub-cooled toward ~90 K",
    densityKgM3: 423,
    role: "fuel",
    notes:
      "The compromise fuel: 6× denser than hydrogen with nearly hydrolox performance, burns clean enough for full-flow staged combustion, and can in principle be synthesized on Mars from CO₂ + H₂O (Sabatier). Its boiling point sits close to LOX, simplifying shared bulkheads.",
  },
  {
    id: "solid",
    name: "AP/HTPB/Al Solid Grain",
    formula: "NH₄ClO₄ + HTPB + Al",
    family: "solid",
    boilingK: null,
    handlingK: "Ambient; grain certified for a limited thermal range",
    densityKgM3: 1750,
    role: "solid grain",
    notes:
      "Ammonium perchlorate oxidizer bound in HTPB rubber with powdered aluminum. No plumbing, no turbopumps, no cryo — light it and it burns to completion. Low Isp (~242–290 s) but huge, instantly-available thrust; the classic booster.",
  },
  {
    id: "nto",
    name: "Nitrogen Tetroxide (NTO)",
    formula: "N₂O₄",
    family: "storable",
    boilingK: 294,
    handlingK: "Ambient (bp 21 °C); kept below ~25 °C",
    densityKgM3: 1442,
    role: "oxidizer",
    notes:
      "Space-storable oxidizer that ignites hypergolically on contact with hydrazine-family fuels — no igniter, infinitely restartable. Toxic, corrosive, and performance is modest (~320–340 s), but it powers decades of station-keeping and the Apollo service module.",
  },
  {
    id: "mmh",
    name: "MMH / UDMH",
    formula: "CH₃NHNH₂ / (CH₃)₂NNH₂",
    family: "hypergolic",
    boilingK: null,
    handlingK: "Ambient, storable for years in space",
    densityKgM3: 880,
    role: "fuel",
    notes:
      "Methylated hydrazines: liquids that store for years on-orbit and combust instantly with NTO. Carcinogenic and nasty to handle on the ground, which is why green monopropellants keep trying to replace them for thrusters.",
  },
];

export interface EngineDef {
  id: string;
  name: string;
  family: Family;
  tier: number;
  baseCostT: number; // propellant tonnes for first unit
  costGrowth: number;
  baseRateTps: number; // propellant t/s per unit
  // Real-world reference card
  ispSl: number | null;
  ispVac: number;
  thrustKn: number;
  massT: number; // flight hardware dry mass — thrust vs. mass is a real tradeoff
  cycle: string;
  mixtureRatio: number | null; // O/F mass ratio
  chamberMpa: number | null;
  throttlePct: number | null;
  real: string;
  blurb: string;
  needsTech?: string; // research id that must be owned
  needsStage?: number; // mission stage index required
}

export const ENGINES: EngineDef[] = [
  {
    id: "solid0",
    name: "S-Series Workshop Motor",
    family: "solid",
    tier: 1,
    baseCostT: 15,
    costGrowth: 1.15,
    baseRateTps: 0.1,
    ispSl: 242,
    ispVac: 268,
    thrustKn: 890,
    massT: 0.4,
    cycle: "Solid grain (no cycle)",
    mixtureRatio: null,
    chamberMpa: 6.2,
    throttlePct: null,
    real: "Space Shuttle SRB class",
    blurb:
      "AP/HTPB/Al composite grain cast into a steel case. Zero moving parts, zero chill-down — once ignited it burns the whole grain. Thrust is set by the grain's internal geometry.",
  },
  {
    id: "ker1",
    name: "Kestrel-9 Booster",
    family: "kerolox",
    tier: 2,
    baseCostT: 120,
    costGrowth: 1.15,
    baseRateTps: 0.9,
    ispSl: 282,
    ispVac: 311,
    thrustKn: 845,
    massT: 0.5,
    cycle: "Gas generator (open)",
    mixtureRatio: 2.36,
    chamberMpa: 9.7,
    throttlePct: 40,
    real: "Merlin 1D class — RP-1/LOX",
    blurb:
      "A gas tap-off spins the turbopump, then dumps overboard — simple and throttleable down to ~40%. RP-1 runs through the chamber jacket first, absorbing heat as regenerative coolant.",
  },
  {
    id: "hyper1",
    name: "Scorpion ACS Cluster",
    family: "hypergolic",
    tier: 2,
    baseCostT: 350,
    costGrowth: 1.16,
    baseRateTps: 1.8,
    ispSl: null,
    ispVac: 320,
    thrustKn: 90,
    massT: 0.15,
    cycle: "Pressure-fed (hypergolic)",
    mixtureRatio: 1.65,
    chamberMpa: 1.0,
    throttlePct: null,
    real: "NTO/MMH thruster class",
    blurb:
      "No igniter, no pumps — open the valves and NTO + MMH combust on contact. Pressure-fed simplicity and instant restarts make hypergolics the standard for reaction control and orbital maneuvering.",
  },
  {
    id: "ker2",
    name: "K2-SC Main Stage",
    family: "kerolox",
    tier: 3,
    baseCostT: 2400,
    costGrowth: 1.16,
    baseRateTps: 4.5,
    ispSl: 311,
    ispVac: 338,
    thrustKn: 1900,
    massT: 2.2,
    cycle: "Ox-rich staged combustion",
    mixtureRatio: 2.6,
    chamberMpa: 25.7,
    throttlePct: 47,
    real: "RD-180 class — RP-1/LOX",
    blurb:
      "Preburns all the LOX with a little RP-1 into hot oxygen-rich gas, drives the turbine, then burns it in the chamber. Nothing dumped — the 'closed' cycle buys ~30 s of Isp over gas generators. Soviet metallurgy made ox-rich preburners survivable.",
  },
  {
    id: "hydro_upper",
    name: "CEL-10 Upper Stage",
    family: "hydrolox",
    tier: 4,
    baseCostT: 12000,
    costGrowth: 1.17,
    baseRateTps: 13,
    ispSl: null,
    ispVac: 465,
    thrustKn: 110,
    massT: 0.3,
    cycle: "Expander (closed)",
    mixtureRatio: 5.88,
    chamberMpa: 4.4,
    throttlePct: 20,
    real: "RL10 class — LH2/LOX",
    blurb:
      "LH2 picks up heat in the chamber wall, expands through a turbine, then burns. No preburner at all — elegant, but turbine power caps thrust ~110 kN. 465 s Isp makes it the king of upper stages.",
  },
  {
    id: "hydro1",
    name: "Hydra-25 Core",
    family: "hydrolox",
    tier: 5,
    baseCostT: 60000,
    costGrowth: 1.17,
    baseRateTps: 32,
    ispSl: 366,
    ispVac: 452,
    thrustKn: 2279,
    massT: 3.5,
    cycle: "Fuel-rich staged combustion",
    mixtureRatio: 6.03,
    chamberMpa: 20.6,
    throttlePct: 67,
    real: "RS-25 class — LH2/LOX",
    blurb:
      "Two preburners run fuel-rich (hot oxygen-rich gas would attack the turbine), driving separate fuel and oxidizer pumps at 20+ MPa. The most efficient large sea-level engine ever flown.",
  },
  {
    id: "meth1",
    name: "Krait FFSC Booster",
    family: "methalox",
    tier: 6,
    baseCostT: 280000,
    costGrowth: 1.18,
    baseRateTps: 95,
    ispSl: 327,
    ispVac: 380,
    thrustKn: 2300,
    massT: 1.6,
    cycle: "Full-flow staged combustion",
    mixtureRatio: 3.6,
    chamberMpa: 30.0,
    throttlePct: 40,
    real: "Raptor class — LCH4/LOX",
    blurb:
      "Two preburners: one ox-rich, one fuel-rich. ALL propellant goes through turbines as gas first, so turbines run cooler at enormous chamber pressure. Methane burns clean — no coking — which is what makes full-flow and rapid reuse practical.",
  },
  {
    id: "hydro2",
    name: "Behemoth Vacuum Core",
    family: "hydrolox",
    tier: 7,
    baseCostT: 1500000,
    costGrowth: 1.18,
    baseRateTps: 260,
    ispSl: 319,
    ispVac: 425,
    thrustKn: 6850,
    massT: 6.6,
    cycle: "Gas generator (open)",
    mixtureRatio: 5.0,
    chamberMpa: 10.0,
    throttlePct: null,
    real: "RS-68 class — LH2/LOX",
    blurb:
      "Trades peak Isp for brutally simple, low-cost manufacture: an ablative chamber and a basic gas generator producing nearly 7 MN. Proof that engineering is optimization, not just maximization.",
  },
  {
    id: "ntr1",
    name: "CINDER Nuclear Thermal",
    family: "nuclear",
    tier: 8,
    baseCostT: 9000000,
    costGrowth: 1.19,
    baseRateTps: 720,
    ispSl: null,
    ispVac: 900,
    thrustKn: 250,
    massT: 3.4,
    cycle: "Nuclear thermal (solid core)",
    mixtureRatio: null,
    chamberMpa: 5.0,
    throttlePct: null,
    real: "NERVA-derived class — pure H₂",
    blurb:
      "A fission reactor heats pure hydrogen to ~2700 K — no oxidizer carried at all. With exhaust of nearly pure H₂ the same energy gives ~900 s Isp. Solid-core fuel temperature caps it; ~2000 s would need gas-core designs.",
  },
];

export interface ResearchNode {
  id: string;
  name: string;
  costRd: number;
  desc: string;
  effect?: string; // human-readable effect
  mult?: { family: Family | "all"; factor: number };
  unlockStage?: number; // stage gate
  prereq?: string; // research id gate
  unlocksEngine?: string;
}

export const RESEARCH: ResearchNode[] = [
  {
    id: "res_kerolox",
    name: "Kerolox Propulsion",
    costRd: 1,
    desc: "RP-1/LOX fundamentals: density 810 kg/m³, ~2.4–2.6 O/F ratio, Isp 280–350 s.",
    effect: "Unlocks Kestrel-9 & Scorpion ACS",
    unlockStage: 1,
    unlocksEngine: "ker1",
  },
  {
    id: "res_regen",
    name: "Regenerative Cooling",
    costRd: 4,
    desc: "Route fuel through hundreds of milled chamber-wall channels so it absorbs heat before injection — cooling and preheating in one pass.",
    effect: "Kerolox output ×1.5",
    mult: { family: "kerolox", factor: 1.5 },
    prereq: "res_kerolox",
  },
  {
    id: "res_stagedcomb",
    name: "Staged Combustion",
    costRd: 9,
    desc: "Preburn a fraction of propellant to drive the turbine, then feed the exhaust into the chamber instead of dumping it. Nothing wasted.",
    effect: "Unlocks K2-SC; kerolox ×1.25",
    mult: { family: "kerolox", factor: 1.25 },
    prereq: "res_regen",
    unlocksEngine: "ker2",
    unlockStage: 2,
  },
  {
    id: "res_hydrolox",
    name: "Hydrolox Propulsion",
    costRd: 20,
    desc: "Liquid hydrogen at 20 K — the coldest propellant in service. 71 kg/m³, huge tanks, but 450+ s of Isp.",
    effect: "Unlocks CEL-10 & Hydra-25",
    unlockStage: 3,
    unlocksEngine: "hydro_upper",
  },
  {
    id: "res_expander",
    name: "Expander Cycle",
    costRd: 32,
    desc: "Let regeneratively heated H₂ expand across the turbine — closed cycle with no preburner, capped at moderate thrust.",
    effect: "Hydrolox ×1.5",
    mult: { family: "hydrolox", factor: 1.5 },
    prereq: "res_hydrolox",
  },
  {
    id: "res_densify",
    name: "Propellant Densification",
    costRd: 55,
    desc: "Sub-cool cryogens toward their freezing point: LOX to ~66 K, CH₄ toward 90 K. Denser propellant = more mass per tank volume.",
    effect: "All cryogenic output ×1.35",
    mult: { family: "all", factor: 1.35 },
    prereq: "res_stagedcomb",
    unlockStage: 4,
  },
  {
    id: "res_methalox",
    name: "Methalox Propulsion",
    costRd: 90,
    desc: "Liquid methane at 112 K — 6× denser than LH2, clean-burning, Mars-synthesizable.",
    effect: "Unlocks Krait FFSC",
    prereq: "res_densify",
    unlockStage: 5,
    unlocksEngine: "meth1",
  },
  {
    id: "res_ffsc",
    name: "Full-Flow Staged Combustion",
    costRd: 140,
    desc: "Ox-rich + fuel-rich preburners in parallel: every gram of propellant passes through a turbine first. Cooler turbines, 300 bar chambers.",
    effect: "Methalox ×1.6",
    mult: { family: "methalox", factor: 1.6 },
    prereq: "res_methalox",
  },
  {
    id: "res_deepspace",
    name: "Behemoth Upper Stage",
    costRd: 220,
    desc: "Abandoning efficiency for thrust: giant ablative chambers and dump-everything gas generators.",
    effect: "Unlocks Behemoth",
    prereq: "res_hydrolox",
    unlockStage: 6,
    unlocksEngine: "hydro2",
  },
  {
    id: "res_massfrac",
    name: "Mass Fraction Optimization",
    costRd: 300,
    desc: "Shave inert mass — common bulkheads, isogrid tanks, composite overwrap. Every kg of structure is a kg of payload.",
    effect: "All output ×1.4 · stage dry mass ×0.78",
    mult: { family: "all", factor: 1.4 },
    unlockStage: 6,
  },
  {
    id: "res_ntr",
    name: "NERVA Heritage Program",
    costRd: 500,
    desc: "Reactor-heated hydrogen, no oxidizer at all. 900 s Isp doubles chemical performance.",
    effect: "Unlocks CINDER NTR",
    unlockStage: 7,
    unlocksEngine: "ntr1",
  },
];

export interface Mission {
  name: string;
  stageLabel: string;
  dv: number; // m/s the mission profile demands
  durationS: number; // mission burn duration
  rewardRd: number;
  deltaTwrNote: string;
}

export const MISSIONS: Mission[] = [
  {
    name: "Sounding Hop",
    stageLabel: "Stage 1 — Sounder",
    dv: 1500,
    durationS: 20,
    rewardRd: 2,
    deltaTwrNote: "Straight up, straight down. Gravity losses are everything.",
  },
  {
    name: "Orbital Insertion",
    stageLabel: "Stage 2 — LEO",
    dv: 9400,
    durationS: 40,
    rewardRd: 6,
    deltaTwrNote: "LEO needs ~9.4 km/s budgeted: 7.8 orbital + ~1.5 gravity/drag/steering losses.",
  },
  {
    name: "GTO Delivery",
    stageLabel: "Stage 3 — GTO",
    dv: 11800,
    durationS: 55,
    rewardRd: 14,
    deltaTwrNote: "LEO→GTO burn ~2.4 km/s. The upper stage's job, not the booster's.",
  },
  {
    name: "Trans-Lunar Injection",
    stageLabel: "Stage 4 — TLI",
    dv: 12500,
    durationS: 70,
    rewardRd: 30,
    deltaTwrNote: "+3.2 km/s from LEO. This is where hydrolox earns its giant tanks.",
  },
  {
    name: "Mars Transfer",
    stageLabel: "Stage 5 — TMI",
    dv: 14300,
    durationS: 90,
    rewardRd: 60,
    deltaTwrNote: "Hohmann window every ~26 months. Departure ~3.6 km/s from LEO.",
  },
  {
    name: "Outer Planet Injection",
    stageLabel: "Stage 6 — Jovian",
    dv: 16700,
    durationS: 110,
    rewardRd: 120,
    deltaTwrNote: "Jupiter transfer ~6.3 km/s past LEO. Chemical staging starts to hurt.",
  },
  {
    name: "Comet Intercept",
    stageLabel: "Stage 7 — Rendezvous",
    dv: 21000,
    durationS: 140,
    rewardRd: 240,
    deltaTwrNote: "Matching a comet's inclined orbit: Δv demand explodes. You want NTR.",
  },
  {
    name: "Crewed Mars Stack",
    stageLabel: "Stage 8 — Flagship",
    dv: 26000,
    durationS: 170,
    rewardRd: 500,
    deltaTwrNote: "Full propulsive Mars architecture: transit, entry burn, return injection.",
  },
  {
    name: "Kuiper Express",
    stageLabel: "Stage 9 — Interstellar-edge",
    dv: 32000,
    durationS: 210,
    rewardRd: 1100,
    deltaTwrNote: "Beyond Pluto. 32 km/s of staged Δv — the rocket equation's endgame.",
  },
];

export interface Perk {
  id: string;
  name: string;
  desc: string;
  max: number;
  baseCost: number;
}

export const PERKS: Perk[] = [
  {
    id: "p_umbilical",
    name: "Umbilical Systems",
    desc: "Autoloader runs the manual fueling pump for you, once per second.",
    max: 1,
    baseCost: 3,
  },
  {
    id: "p_injector",
    name: "Injector Dynamics",
    desc: "Coaxial swirl injectors: manual pump +50% per level.",
    max: 5,
    baseCost: 2,
  },
  {
    id: "p_densified",
    name: "Densified Loading",
    desc: "Sub-cooled propellant on the pad: all production +10% per level.",
    max: 5,
    baseCost: 4,
  },
  {
    id: "p_standard",
    name: "Standardized Stages",
    desc: "Common tooling: mission fueling cost −6% per level.",
    max: 5,
    baseCost: 3,
  },
];

export const K_PER_CLICK_T = 0.4; // manual pump tonnes
export const ENGINE_TIER_CAP = 200;

// ------------------------------------------------------------------
// Propellant plant — the refinery side of the game. Each propellant
// family is made by a real industrial chemical process, and each line
// has three limiting factors you upgrade separately:
//   r — reactors/furnaces: how fast chemistry happens
//   p — transfer pumps: how fast product moves to the tank farm
//       (throughput cap: reactors beyond pump capacity stall)
//   v — pressure vessels: storage pressure & density, adds capacity
//       and a small rate bonus (denser propellant, faster loading)
// ------------------------------------------------------------------

export interface PlantLine {
  family: Family;
  name: string;
  equation: string; // the governing chemistry
  process: string; // how the plant physically does it
  feedstock: string; // what it consumes
  limiting: string; // the real-world limiting factor
  baseCostT: number; // reactor level-1 cost (tonnes of propellant equiv)
  needsTech?: string; // research gate, mirrors engine unlocks
  needsStage?: number;
}

export const PLANT_LINES: PlantLine[] = [
  {
    family: "solid",
    name: "Grain Casting Plant",
    equation: "NH₄ClO₄ + Al + HTPB → cured grain",
    process:
      "Ammonium perchlorate oxidizer and aluminum powder are folded into liquid HTPB rubber in a vertical mixer under vacuum (trapped gas = cracks = CATO), cast into the motor case around a mandrel, then cured for days at ~60 °C.",
    feedstock: "AP oxidizer, aluminum powder, HTPB binder",
    limiting:
      "Cure time. You can't rush polymer crosslinking — more casting pits and mixers are the only way to parallelize.",
    baseCostT: 25,
  },
  {
    family: "kerolox",
    name: "ASU + RP-1 Refining",
    equation: "air →(−183 °C distillation) LOX + N₂ · crude → RP-1",
    process:
      "An air separation unit compresses air, strips water and CO₂, then cryo-distills it — O₂ liquefies at 90 K and is drawn off the column. RP-1 is hydrotreated kerosene: sulfur and alkenes are scrubbed out so the fuel won't coke in regenerative cooling channels.",
    feedstock: "Air, crude oil, compression power",
    limiting:
      "Compressor power. Cryogenic distillation is pure energy — the pumps moving LOX to the farm are usually the bottleneck.",
    baseCostT: 150,
    needsTech: "res_kerolox",
  },
  {
    family: "hypergolic",
    name: "Hydrazine Synthesis",
    equation: "NH₃ + NaOCl → N₂H₄ → MMH/UDMH · NH₃ → HNO₃ → N₂O₄",
    process:
      "The Raschig process: ammonia reacts with sodium hypochlorite through chloramine to hydrazine, then methylation yields MMH or UDMH. NTO comes from oxidizing ammonia to nitric acid and dehydrating to N₂O₄. Everything is viciously toxic — remotely operated, double-walled, scrubber-backed.",
    feedstock: "Ammonia, hypochlorite, methanol",
    limiting:
      "Reactor residence time and scrubber capacity. Yield per pass is deliberately kept low because runaway hydrazine decomposition is how plants disappear.",
    baseCostT: 400,
    needsTech: "res_kerolox",
  },
  {
    family: "hydrolox",
    name: "Electrolysis + Liquefaction",
    equation: "2 H₂O →(electrolysis) 2 H₂ + O₂ · H₂ →(20 K) LH2",
    process:
      "PEM electrolyzers split water at ~50 kWh per kg of hydrogen; the oxygen is a free bonus LOX stream. Hydrogen then runs a Claude-cycle liquefier: compress, cool with nitrogen, expand through turbines, repeat until 20 K — about a third of the energy content is spent just liquefying it.",
    feedstock: "Water, enormous amounts of electricity",
    limiting:
      "Electrical power and liquefier train capacity. The liquefaction cold-box, not the electrolyzer, is usually rate-limiting.",
    baseCostT: 2500,
    needsTech: "res_hydrolox",
  },
  {
    family: "methalox",
    name: "Sabatier Reactor Plant",
    equation: "CO₂ + 4 H₂ →(Ru catalyst, ~400 °C) CH₄ + 2 H₂O",
    process:
      "Carbon dioxide and hydrogen (fed from the hydrolox electrolyzers) pass over a ruthenium catalyst — exothermic, self-heating once lit. The methane is dried and liquefied at 112 K. This is the same reaction SpaceX plans to run on Mars, eating the atmosphere for propellant.",
    feedstock: "CO₂, H₂ feed, catalyst beds",
    limiting:
      "Hydrogen feed supply and heat rejection. The reactor makes its own heat — pumps and condensers decide how much product you actually bottle.",
    baseCostT: 20000,
    needsTech: "res_methalox",
  },
  {
    family: "nuclear",
    name: "H₂ Feed Purification",
    equation: "H₂ →(99.9999% purity) reactor-grade propellant",
    process:
      "NTRs pump raw hydrogen through a fission core — no combustion at all. The plant side is purification and cold storage: any impurity plating onto fuel elements creates hot spots. Multi-stage palladium-membrane purifiers polish electrolysis hydrogen to reactor grade.",
    feedstock: "Crude H₂, cryo storage, palladium membranes",
    limiting:
      "Membrane flux. Purification is a slow single-file process — parallelism (more vessels) is the only lever.",
    baseCostT: 120000,
    needsTech: "res_ntr",
  },
];

export const PLANT_REACTOR_MAX = 10;
export const PLANT_PUMP_MAX = 10;
export const PLANT_VESSEL_MAX = 8;
// production multiplier per reactor level / per vessel level
export const PLANT_REACTOR_MULT = 1.3;
export const PLANT_VESSEL_MULT = 1.06;
// reactors are only effective up to pumpLevel + this margin
export const PLANT_PUMP_MARGIN = 1;
// tank farm: base capacity and growth per level
export const TANK_BASE_CAP_T = 150;
export const TANK_CAP_GROWTH = 2.8;
export const TANK_BASE_COST_T = 90;
export const TANK_COST_GROWTH = 3.0;
// each pressure-vessel level anywhere adds 12% storage density
export const VESSEL_CAP_BONUS = 0.12;
// lifetime propellant (tonnes) the player must manufacture before the
// rocketry division opens — the early game is pure fuel production
export const ROCKETRY_UNLOCK_LIFETIME_T = 250;

// ---------- formatters ----------
// ------------------------------------------------------------------
// Vehicle assembly — real sizing math. A stage's dry mass is tankage
// + plumbing (a family-dependent fraction of the propellant load)
// plus the engines themselves. Stage Δv comes from the Tsiolkovsky
// equation, stacked from the uppermost stage down; liftoff TWR from
// the first stage's thrust over total weight. Building the rocket IS
// the rocket equation: undershoot Δv and you never reach orbit.
// ------------------------------------------------------------------

export interface StageCfg {
  engineId: string;
  count: number; // flight engines allocated (must be owned)
  propT: number; // designed propellant load
}

export const VEHICLE_MAX_STAGES = 4;
export const MIN_STAGE_PROP_T = 5;

// tank + structure fraction of the propellant load, per family:
// hydrolox insulation and NTR shielding are heavy, kerolox tank
// walls are among the lightest structure ever flown
export const STRUCT_FRAC: Record<Family, number> = {
  solid: 0.14,
  kerolox: 0.08,
  hydrolox: 0.13,
  methalox: 0.09,
  hypergolic: 0.1,
  nuclear: 0.16,
};

export const G0 = 9.80665;

export function payloadMassT(stageCount: number): number {
  return 2 + 0.5 * stageCount; // avionics, fairing, interstage plumbing
}

export interface StagePerf {
  cfg: StageCfg;
  engine: EngineDef | null;
  valid: boolean;
  dryT: number;
  wetT: number;
  thrustKn: number;
  dv: number;
}

export interface VehiclePerf {
  stages: StagePerf[];
  payloadT: number;
  liftoffT: number;
  twr: number;
  dvTotal: number;
  propT: number;
  valid: boolean;
}

export function computeVehicle(
  stages: StageCfg[],
  ctx: { enginesOwned: Record<string, number>; research: Record<string, boolean> }
): VehiclePerf {
  const dryFactor = ctx.research.res_massfrac ? 0.78 : 1;
  const rows: StagePerf[] = stages.map((cfg) => {
    const engine = ENGINES.find((e) => e.id === cfg.engineId) ?? null;
    const owned = engine ? ctx.enginesOwned[engine.id] ?? 0 : 0;
    const valid =
      !!engine && cfg.count >= 1 && cfg.propT >= MIN_STAGE_PROP_T && owned >= cfg.count;
    const dryT = engine
      ? cfg.propT * STRUCT_FRAC[engine.family] * dryFactor + engine.massT * cfg.count
      : 0;
    return {
      cfg,
      engine,
      valid,
      dryT,
      wetT: engine ? dryT + cfg.propT : 0,
      thrustKn: engine ? engine.thrustKn * cfg.count : 0,
      dv: 0,
    };
  });

  const payloadT = payloadMassT(rows.length);
  let above = payloadT;
  for (let i = rows.length - 1; i >= 0; i--) {
    const st = rows[i];
    if (!st.valid || !st.engine) continue;
    const m0 = st.wetT + above;
    const mf = st.dryT + above;
    st.dv = st.engine.ispVac * G0 * Math.log(m0 / mf);
    above = m0;
  }
  const first = rows[0];
  return {
    stages: rows,
    payloadT,
    liftoffT: above,
    twr: first && first.thrustKn > 0 ? first.thrustKn / (above * G0) : 0,
    dvTotal: rows.reduce((a, r) => a + r.dv, 0),
    propT: rows.reduce((a, r) => a + r.cfg.propT, 0),
    valid: rows.length > 0 && rows.every((r) => r.valid),
  };
}

export function engineUnlocked(
  e: EngineDef,
  research: Record<string, boolean>,
  nextMission: number
): boolean {
  if (e.needsTech && !research[e.needsTech]) return false;
  if (e.needsStage != null && nextMission < e.needsStage) return false;
  const gate = RESEARCH.find((r) => r.unlocksEngine === e.id);
  if (gate && !research[gate.id]) return false;
  if (gate?.unlockStage != null && nextMission < gate.unlockStage) return false;
  return true;
}

// ------------------------------------------------------------------
// Review boards — flight certification questions. Real engineering,
// real answers: the explanation is the point, the RD is the excuse.
// ------------------------------------------------------------------

export interface Cert {
  id: string;
  tier: 1 | 2 | 3 | 4;
  needsStage: number;
  rewardRd: number;
  q: string;
  choices: string[];
  answer: number;
  explain: string;
}

export const CERT_TIERS: { tier: 1 | 2 | 3 | 4; label: string }[] = [
  { tier: 1, label: "Cadet Boards" },
  { tier: 2, label: "Engineer Boards" },
  { tier: 3, label: "Senior Boards" },
  { tier: 4, label: "Flight Director Boards" },
];

export const CERTS: Cert[] = [
  {
    id: "cert_isp",
    tier: 1,
    needsStage: 0,
    rewardRd: 2,
    q: "Specific impulse (Isp) is quoted in seconds. What does a higher Isp physically mean?",
    choices: [
      "The engine burns hotter",
      "More impulse per unit weight-flow of propellant — higher exhaust velocity",
      "The engine is physically larger",
      "The propellant is denser",
    ],
    answer: 1,
    explain:
      "Isp = exhaust velocity ÷ g₀. It is propellant efficiency: how much momentum each kilogram of propellant buys, completely independent of how big or thrusty the engine is.",
  },
  {
    id: "cert_log",
    tier: 1,
    needsStage: 0,
    rewardRd: 2,
    q: "In Δv = Isp·g₀·ln(m₀/m_f), the mass ratio sits inside a logarithm. The practical consequence?",
    choices: [
      "Δv grows linearly with propellant",
      "Each extra increment of Δv costs exponentially more propellant",
      "Mass doesn't matter much",
      "Isp matters only at liftoff",
    ],
    answer: 1,
    explain:
      "The logarithm is the tyrant of rocketry: doubling Δv demands roughly squaring the mass ratio. It's why propellant dominates launch vehicles and why staging exists.",
  },
  {
    id: "cert_twr",
    tier: 1,
    needsStage: 0,
    rewardRd: 2,
    q: "A vehicle lifts off with thrust-to-weight ratio below 1. What happens?",
    choices: [
      "It rises slowly but eventually orbits",
      "It consumes extra propellant but survives",
      "It never leaves the pad — net acceleration is downward",
      "Nothing; TWR only matters in vacuum",
    ],
    answer: 2,
    explain:
      "TWR < 1 means gravity wins at t=0. Practical ascent vehicles design for 1.2–1.5: enough to beat gravity losses without dragging huge engines to altitude.",
  },
  {
    id: "cert_staging",
    tier: 1,
    needsStage: 0,
    rewardRd: 2,
    q: "Why do rockets use stages instead of one giant single stage?",
    choices: [
      "Stages look impressive to investors",
      "Dropping spent tanks and engines shrinks m_f, giving the next stage a fresh mass ratio",
      "Single stages overheat",
      "It reduces the total propellant needed by half",
    ],
    answer: 1,
    explain:
      "Staging attacks the dry-mass term: once a tank is empty it's dead weight, so jettison it. Two stages with modest ratios beat one stage with an impossible one.",
  },
  {
    id: "cert_g0",
    tier: 1,
    needsStage: 0,
    rewardRd: 2,
    q: "In the rocket equation, what is g₀?",
    choices: [
      "Local gravity at the launch site",
      "Gravity at orbital altitude",
      "Standard gravity, 9.80665 m/s² — a fixed unit conversion",
      "The engine's gravitational parameter",
    ],
    answer: 2,
    explain:
      "g₀ is defined sea-level standard gravity used purely to convert Isp from seconds into exhaust velocity (ve = Isp·g₀). It never changes, even on the Moon.",
  },
  {
    id: "cert_gravloss",
    tier: 1,
    needsStage: 0,
    rewardRd: 2,
    q: "Ascent to LEO spends ~1.5 km/s more Δv than orbital velocity alone. Where does it go?",
    choices: [
      "Air resistance only",
      "Gravity losses while thrusting vertically, plus drag and steering losses",
      "The rocket equation's log term",
      "Re-entry heating",
    ],
    answer: 1,
    explain:
      "Every second spent climbing, gravity subtracts 9.8 m/s of ideal Δv. Slow vertical climbs pay more; that's why vehicles pitch over promptly into a gravity turn.",
  },
  {
    id: "cert_mixture",
    tier: 2,
    needsStage: 1,
    rewardRd: 4,
    q: "Engine mixture ratios run fuel-rich of stoichiometric. Why?",
    choices: [
      "Fuel is cheaper than oxidizer",
      "Unburned light molecules lower exhaust molecular weight, raising exhaust velocity",
      "Oxidizer-rich exhaust melts the nozzle",
      "It simplifies tank plumbing",
    ],
    answer: 1,
    explain:
      "Exhaust velocity scales like √(T/M): slightly cooler gas made of lighter molecules (H₂, CO) beats hotter heavy gas. Every flying engine is deliberately soot-rich, not complete.",
  },
  {
    id: "cert_gg",
    tier: 2,
    needsStage: 1,
    rewardRd: 4,
    q: "What separates a gas-generator cycle from staged combustion?",
    choices: [
      "Gas generators are pressure-fed",
      "GG dumps turbine exhaust overboard; staged combustion sends it into the chamber",
      "Staged combustion has no turbopump",
      "GG runs hotter in the chamber",
    ],
    answer: 1,
    explain:
      "The open cycle throws away the propellant that spun the turbine (~2–5%), trading Isp for simplicity. Closed cycles burn everything — worth ~15–30 s of Isp, at brutal engineering cost.",
  },
  {
    id: "cert_regen",
    tier: 2,
    needsStage: 1,
    rewardRd: 4,
    q: "Regenerative cooling in a liquid engine works by…",
    choices: [
      "Spraying water on the nozzle",
      "Ablative liners that char away",
      "Routing fuel through channels milled in the chamber wall before injection",
      "Radiating heat into space",
    ],
    answer: 2,
    explain:
      "Fuel enters jacket channels, absorbs wall heat (keeping steel below melt), arrives preheated at the injector. One flow does two jobs — cooling and preheating.",
  },
  {
    id: "cert_densify",
    tier: 2,
    needsStage: 1,
    rewardRd: 4,
    q: "Falcon 9 sub-cools its LOX below the boiling point. The benefit?",
    choices: [
      "The engines run cleaner",
      "Denser propellant packs more mass into the same tank volume",
      "It eliminates boiloff entirely",
      "It prevents pogo oscillation",
    ],
    answer: 1,
    explain:
      "Densified LOX (~66–75 K) buys several percent more propellant per tank. Tanks are the vehicle's volume budget — density is payload. The cost is harder chill-down and icing.",
  },
  {
    id: "cert_hypergolic",
    tier: 2,
    needsStage: 1,
    rewardRd: 4,
    q: "Why do spacecraft reaction-control systems favor hypergolic propellants?",
    choices: [
      "They have the highest Isp available",
      "They ignite on contact — no igniter, instant reliable restarts, storable for years",
      "They are non-toxic and cheap",
      "They freeze at ambient temperature",
    ],
    answer: 1,
    explain:
      "NTO + hydrazine-family fuels combust the instant valves open. Reliability over thousands of restarts beats performance — which is exactly the thruster design brief.",
  },
  {
    id: "cert_solid",
    tier: 2,
    needsStage: 1,
    rewardRd: 4,
    q: "Once ignited, a solid rocket motor can be…",
    choices: [
      "Throttled like a liquid engine",
      "Shut down and restarted later",
      "Neither throttled nor shut down — thrust is fixed by grain geometry until burnout",
      "Refueled in flight",
    ],
    answer: 2,
    explain:
      "The grain IS the tank, injector and engine. Burn area (set by the mandrel shape) fixes thrust; the only 'control' is shape at casting and perhaps thrust termination ports.",
  },
  {
    id: "cert_expander",
    tier: 3,
    needsStage: 3,
    rewardRd: 8,
    q: "The expander cycle (RL10) is inherently thrust-limited because…",
    choices: [
      "Hydrogen is too cold to pump fast",
      "Turbine power comes only from heat picked up in the chamber jacket — that energy caps the pumps",
      "The nozzle is too large",
      "It cannot reach full chamber pressure",
    ],
    answer: 1,
    explain:
      "No preburner exists: the sole energy source is waste heat through the wall. Elegant and efficient, but you can't pump enough flow for big thrust — perfect for upper stages.",
  },
  {
    id: "cert_lh2",
    tier: 3,
    needsStage: 3,
    rewardRd: 8,
    q: "Liquid hydrogen's notorious handling difficulty comes mainly from…",
    choices: [
      "Its toxicity",
      "A 20 K boiling point and 71 kg/m³ density — huge insulated tanks, leaks, embrittlement",
      "Its corrosiveness",
      "Radioactive decay products",
    ],
    answer: 1,
    explain:
      "H₂ is the coldest, least dense liquid in service: molecular leakage through seals, metal embrittlement, and tank volumes several times larger per tonne than kerolox.",
  },
  {
    id: "cert_ffsc",
    tier: 3,
    needsStage: 3,
    rewardRd: 8,
    q: "Full-flow staged combustion's headline advantage over other closed cycles?",
    choices: [
      "It needs no ignition system",
      "All mass flow passes through turbines as gas, so turbines run cooler at the same power",
      "It eliminates the chamber entirely",
      "It works without cryogenics",
    ],
    answer: 1,
    explain:
      "Splitting ox-rich and fuel-rich preburners means each turbine handles a cooler gas at full flow. Raptor exploits it to run 300 bar chambers without melting turbines.",
  },
  {
    id: "cert_upper",
    tier: 3,
    needsStage: 3,
    rewardRd: 8,
    q: "Hydrolox dominates upper stages even though LH2 is a nightmare. Why?",
    choices: [
      "It is the cheapest propellant",
      "In vacuum only Isp matters much — 450+ s beats every density compromise",
      "It needs no ignition",
      "It is densest per unit energy",
    ],
    answer: 1,
    explain:
      "Upper-stage tanks are small and burn times long, so the density penalty stops mattering while the Isp dividend compounds across the whole mission Δv.",
  },
  {
    id: "cert_mars",
    tier: 3,
    needsStage: 3,
    rewardRd: 8,
    q: "Methalox is the leading candidate for Mars-launched vehicles because…",
    choices: [
      "Methane is abundant on Mars",
      "CH₄ can be synthesized from atmospheric CO₂ + H₂ via the Sabatier reaction",
      "Methane needs no cooling on Mars",
      "Methalox engines work without oxygen",
    ],
    answer: 1,
    explain:
      "CO₂ + 4H₂ → CH₄ + 2H₂O over a ruthenium catalyst. Import only hydrogen (or crack water); the atmosphere supplies carbon. LOX comes from the same CO₂ stream.",
  },
  {
    id: "cert_pc",
    tier: 3,
    needsStage: 3,
    rewardRd: 8,
    q: "Raising chamber pressure — Raptor's 300 bar — primarily buys…",
    choices: [
      "Lower propellant temperature",
      "Compact high-thrust engines and better expansion efficiency, at extreme pump cost",
      "Simpler turbopumps",
      "Better throttle response",
    ],
    answer: 1,
    explain:
      "High pc shrinks the engine for a given thrust and improves nozzle pressure ratios. The price is turbopumps approaching 100 MW — the engineering frontier, not the physics.",
  },
  {
    id: "cert_ntr_isp",
    tier: 4,
    needsStage: 5,
    rewardRd: 15,
    q: "NERVA's ~900 s Isp comes from…",
    choices: [
      "Burning hydrogen extremely hot with oxygen",
      "Heating pure H₂ to ~2700 K — exhaust speed scales with √(T/M) and H₂ has the lightest molecule",
      "A nuclear ramjet effect",
      "Eliminating the nozzle",
    ],
    answer: 1,
    explain:
      "No combustion: a fission core is the heat source. The performance secret is molecular weight 2 (pure hydrogen) — nothing carried in a tank beats it per unit energy.",
  },
  {
    id: "cert_ntr_twr",
    tier: 4,
    needsStage: 5,
    rewardRd: 15,
    q: "Why are nuclear thermal engines poor first-stage choices?",
    choices: [
      "They cannot operate in atmosphere",
      "A solid reactor core must stay far below fuel melt temperature, capping thrust-to-weight",
      "Hydrogen is too dense",
      "They require zero gravity to start",
    ],
    answer: 1,
    explain:
      "The fuel elements must survive ~2700 K without melting or fission-product release, so cores run conservative and thrust stays low — superb Isp, feeble acceleration.",
  },
  {
    id: "cert_stagenumbers",
    tier: 4,
    needsStage: 5,
    rewardRd: 15,
    q: "Two stages with mass ratio 4 each versus one stage with ratio 16 — same Isp. What's the real difference?",
    choices: [
      "The single stage wins — no separation events",
      "Equal Δv on paper, but the staged vehicle drops dead structure instead of carrying it the whole way",
      "The two-stage vehicle needs less Isp",
      "Mass ratio doesn't appear in the rocket equation",
    ],
    answer: 1,
    explain:
      "ln(4)+ln(4) = ln(16), so paper Δv ties. Staging wins structurally: a single ratio-16 stage must be nearly all tank — 90%+ propellant fraction is at the edge of materials science.",
  },
  {
    id: "cert_massfrac",
    tier: 4,
    needsStage: 5,
    rewardRd: 15,
    q: "Improving a stage's mass fraction (propellant ÷ wet mass) helps most through…",
    choices: [
      "Bigger engines",
      "Higher chamber pressure",
      "Cutting inert mass — tank materials, common bulkheads, integrated structures",
      "Richer mixture ratios",
    ],
    answer: 2,
    explain:
      "The mass ratio m₀/m_f is everything. Structure is the enemy: isogrid milling, common bulkheads and composite overwraps convert dead mass directly into Δv.",
  },
  {
    id: "cert_coking",
    tier: 4,
    needsStage: 5,
    rewardRd: 15,
    q: "RP-1 is refined to tight sulfur and alkene specifications because…",
    choices: [
      "Sulfur improves Isp",
      "Coking deposits from those compounds block regenerative cooling channels",
      "It freezes at altitude",
      "Turbopumps reject sulfur",
    ],
    answer: 1,
    explain:
      "At 300+ K wall temperatures, alkenes polymerize and sulfur corrodes: coke builds in the exact channels carrying your coolant. Rocket-grade kerosene is a specialty fuel, not pump gasoline.",
  },
  {
    id: "cert_maxq",
    tier: 4,
    needsStage: 5,
    rewardRd: 15,
    q: "Launch vehicles throttle down through 'max-Q'. That is…",
    choices: [
      "Maximum chamber pressure",
      "Peak dynamic pressure (½ρv²) in mid-ascent — throttling caps structural and aero loads",
      "The moment of stage separation",
      "Maximum quadrature, a guidance mode",
    ],
    answer: 1,
    explain:
      "Density falls as speed rises; their product peaks ~10–14 km altitude. Vehicles throttle into the bucket to keep the airframe inside its load limits, then recover thrust.",
  },
];

// ------------------------------------------------------------------
// Milestones — program achievements paying flight-proven elements.
// ------------------------------------------------------------------

export interface VehicleSummary {
  dvTotal: number;
  twr: number;
  valid: boolean;
}

export interface MilestoneCtx {
  launches: number;
  lifetimeT: number;
  nextMission: number;
  researchOwned: number;
  certsPassed: number;
  engines: Record<string, number>;
  vehicle: VehicleSummary;
}

export interface Milestone {
  id: string;
  name: string;
  desc: string;
  rewardVe: number;
  check: (c: MilestoneCtx) => boolean;
}

export const MILESTONES: Milestone[] = [
  {
    id: "m_first_launch",
    name: "First Flight",
    desc: "Fly any mission.",
    rewardVe: 2,
    check: (c) => c.launches >= 1,
  },
  {
    id: "m_ten",
    name: "Operational Tempo",
    desc: "Complete 10 launches.",
    rewardVe: 3,
    check: (c) => c.launches >= 10,
  },
  {
    id: "m_hundred",
    name: "Flight Line",
    desc: "Complete 100 launches.",
    rewardVe: 10,
    check: (c) => c.launches >= 100,
  },
  {
    id: "m_leo",
    name: "Orbit Achieved",
    desc: "Reach Stage 2 — LEO.",
    rewardVe: 4,
    check: (c) => c.nextMission >= 2,
  },
  {
    id: "m_mars",
    name: "Mars Window",
    desc: "Reach Stage 5 — TMI.",
    rewardVe: 6,
    check: (c) => c.nextMission >= 5,
  },
  {
    id: "m_kuiper",
    name: "Edge of the Map",
    desc: "Reach Stage 9 — Kuiper.",
    rewardVe: 25,
    check: (c) => c.nextMission >= 9,
  },
  {
    id: "m_kt",
    name: "Bulk Propellant",
    desc: "Produce 10 kt lifetime propellant.",
    rewardVe: 3,
    check: (c) => c.lifetimeT >= 10_000,
  },
  {
    id: "m_mt",
    name: "Megatonne Plant",
    desc: "Produce 1 Mt lifetime propellant.",
    rewardVe: 6,
    check: (c) => c.lifetimeT >= 1_000_000,
  },
  {
    id: "m_research5",
    name: "Research Culture",
    desc: "Own 5 research programs.",
    rewardVe: 4,
    check: (c) => c.researchOwned >= 5,
  },
  {
    id: "m_dv12",
    name: "Heavy Design Bureau",
    desc: "Assemble a vehicle with 12 km/s Δv.",
    rewardVe: 5,
    check: (c) => c.vehicle.dvTotal >= 12_000,
  },
  {
    id: "m_hydro",
    name: "Cold War Chemistry",
    desc: "Own a hydrolox upper stage engine.",
    rewardVe: 4,
    check: (c) => (c.engines.hydro_upper ?? 0) >= 1,
  },
  {
    id: "m_krait",
    name: "Full Flow",
    desc: "Own a Krait FFSC booster.",
    rewardVe: 6,
    check: (c) => (c.engines.meth1 ?? 0) >= 1,
  },
  {
    id: "m_ntr",
    name: "Atoms for Flight",
    desc: "Own a CINDER nuclear thermal engine.",
    rewardVe: 10,
    check: (c) => (c.engines.ntr1 ?? 0) >= 1,
  },
  {
    id: "m_certs12",
    name: "Certified Engineer",
    desc: "Pass 12 review boards.",
    rewardVe: 5,
    check: (c) => c.certsPassed >= 12,
  },
  {
    id: "m_certs_all",
    name: "Chief Engineer",
    desc: "Pass every review board.",
    rewardVe: 8,
    check: (c) => c.certsPassed >= CERTS.length,
  },
];

export function fmt(n: number, digits = 1): string {
  if (!isFinite(n)) return "0";
  const abs = Math.abs(n);
  const units: [number, string][] = [
    [1e12, "Tt"],
    [1e9, "Gt"],
    [1e6, "Mt"],
    [1e3, "kt"],
  ];
  for (const [v, s] of units) {
    if (abs >= v) return `${(n / v).toFixed(abs >= v * 100 ? 0 : digits)} ${s}`;
  }
  if (abs >= 100) return n.toFixed(0);
  if (abs >= 10) return n.toFixed(1);
  return n.toFixed(1);
}

export function fmtInt(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return n.toFixed(0);
}

export function fmtTime(s: number): string {
  if (s >= 60) return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
  return `${Math.ceil(s)}s`;
}

export function kToC(k: number): number {
  return k - 273;
}
