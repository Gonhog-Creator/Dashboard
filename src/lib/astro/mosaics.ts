import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import type {
  MosaicProject,
  MosaicProjectMap,
  MosaicProjectPanel,
  MosaicScanResult,
} from "@/types";
import { parseFitsHeader } from "./fits";

const FITS_EXTENSIONS = new Set([".fit", ".fits", ".fts"]);
const IMAGE_EXTENSIONS = new Set([".svg", ".png", ".jpg", ".jpeg", ".webp"]);
const CACHE_FILE = ".astro-mosaic-cache.json";
const CACHE_VERSION = 3;
const POINTING_TOLERANCE_ARCMIN = 3;
const NAMED_PANEL_DRIFT_FRACTION = 0.5;
const SCAN_CONCURRENCY = 8;
const MAX_PROJECT_DEPTH = 6;

interface MosaicFrame {
  path: string;
  object: string;
  frameType: string;
  filter: string;
  exposureSeconds: number | null;
  width: number | null;
  height: number | null;
  rightAscensionDeg: number | null;
  declinationDeg: number | null;
  groupingScaleArcsec: number;
  dateObs: string;
  bytes: number;
}

interface CachedMosaicFrame extends Omit<MosaicFrame, "bytes"> {
  mtimeMs: number;
  size: number;
}

interface MosaicJob {
  jobId: string;
  filter: string;
  exposureSeconds: number | null;
  centerRaDeg: number | null;
  centerDecDeg: number | null;
  lightFrames: number;
  lightPaths: string[];
  objectNames: string[];
}

interface CacheFileShape {
  version: number;
  files: Record<string, CachedMosaicFrame>;
}

function canonicalPath(p: string) {
  return p.replace(/\\/g, "/").replace(/\/+$/, "");
}

function pathKey(p: string) {
  return canonicalPath(p).toLowerCase();
}

function relToRoot(root: string, p: string) {
  return path.relative(root, p);
}

function cleanedToken(value: unknown) {
  return String(value ?? "").replace(/^['"]|['"]$/g, "").trim();
}

function normalizeFrameType(value: unknown) {
  const token = cleanedToken(value).toUpperCase().replace(/[ _-]+/g, "");
  if (token.includes("LIGHT") || token === "OBJECT" || token === "SCIENCE") return "LIGHT";
  if (token.includes("DARKFLAT") || token.includes("FLATDARK")) return "DARK_FLAT";
  if (token.includes("DARK")) return "DARK";
  if (token.includes("FLAT")) return "FLAT";
  if (token.includes("BIAS") || token.includes("OFFSET")) return "BIAS";
  return "UNKNOWN";
}

function normalizeFilter(value: unknown) {
  const original = cleanedToken(value);
  const token = original.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (token === "S" || token === "S2" || token === "SII" || token.includes("SULFUR") || token.includes("SULPHUR")) return "SII";
  if (token === "H" || token === "HA" || token === "HALPHA" || token.includes("HYDROGENALPHA")) return "HA";
  if (token === "O" || token === "O3" || token === "OIII" || token.includes("OXYGEN")) return "OIII";
  if (token === "L" || token === "LUM" || token === "LUMINANCE") return "L";
  if (token === "R" || token === "RED") return "R";
  if (token === "G" || token === "GREEN") return "G";
  if (token === "B" || token === "BLUE") return "B";
  return original || "UNKNOWN";
}

function exposureKey(value: number | null) {
  return value === null ? "UNKNOWN" : String(Math.round(value * 1000) / 1000);
}

function angularSeparationArcmin(
  ra1Deg: number,
  dec1Deg: number,
  ra2Deg: number,
  dec2Deg: number
) {
  const degreesToRadians = Math.PI / 180;
  const dec1 = dec1Deg * degreesToRadians;
  const dec2 = dec2Deg * degreesToRadians;
  const deltaRa = (ra1Deg - ra2Deg) * degreesToRadians;
  const cosine = Math.max(
    -1,
    Math.min(
      1,
      Math.sin(dec1) * Math.sin(dec2) +
        Math.cos(dec1) * Math.cos(dec2) * Math.cos(deltaRa)
    )
  );
  return (Math.acos(cosine) / degreesToRadians) * 60;
}

/** Explicit mosaic panel suffix, e.g. "NGC 6888_2-3" or "Target 2-3". */
function numberedPanelName(value: unknown) {
  const name = cleanedToken(value).toLowerCase();
  return /[_ -]\d+[-_]\d+$/.test(name) ? name : "";
}

function panelPosition(value: unknown): { row: number; col: number } | null {
  const text = cleanedToken(value);
  const match =
    /(?:^|[_\s-])(\d+)[-_](\d+)\s*$/.exec(text) ??
    /(?:^|[_\s-])(\d+)[-_](\d+)(?=[_\s-]\d+(?:\.\d+)?s[_\s-])/i.exec(text);
  if (!match) return null;
  // AstroHog's acquisition names use the first number across the sky (RA) and
  // the second down the sky (Dec), so they map to column/row in the schematic.
  const col = parseInt(match[1], 10);
  const row = parseInt(match[2], 10);
  // Catalog names can themselves end in large numeric ranges (for example
  // NGC 6960-6995). Those are not panel coordinates and would otherwise make
  // the schematic grid explode.
  if (col < 1 || col > 50 || row < 1 || row > 50) return null;
  return { col, row };
}

function groupingShortFieldArcmin(frame: Pick<MosaicFrame, "width" | "height" | "groupingScaleArcsec">) {
  if (!frame.width || !frame.height || !(frame.groupingScaleArcsec > 0)) return 0;
  const field = (Math.min(frame.width, frame.height) * frame.groupingScaleArcsec) / 60;
  return Number.isFinite(field) && field > 0 ? field : 0;
}

function updateClusterCenter(cluster: {
  centerRaDeg: number;
  centerDecDeg: number;
  frames: MosaicFrame[];
}) {
  const degreesToRadians = Math.PI / 180;
  let x = 0;
  let y = 0;
  let z = 0;
  for (const frame of cluster.frames) {
    if (frame.rightAscensionDeg === null || frame.declinationDeg === null) continue;
    const ra = frame.rightAscensionDeg * degreesToRadians;
    const dec = frame.declinationDeg * degreesToRadians;
    x += Math.cos(dec) * Math.cos(ra);
    y += Math.cos(dec) * Math.sin(ra);
    z += Math.sin(dec);
  }
  const length = Math.sqrt(x * x + y * y + z * z);
  if (length > 0) {
    cluster.centerRaDeg = (Math.atan2(y, x) / degreesToRadians + 360) % 360;
    cluster.centerDecDeg = Math.asin(z / length) / degreesToRadians;
  }
}

/**
 * Port of AstroHogMosaicPipeline.buildIntegrationPlan's pointing clustering:
 * lights are first separated by filter/exposure, clustered within 3 arcmin,
 * and explicitly numbered panels may drift up to half the shorter field edge.
 */
function clusterLights(frames: MosaicFrame[]): { jobs: MosaicJob[]; unresolved: MosaicFrame[] } {
  const lightGroups = new Map<string, MosaicFrame[]>();
  for (const frame of frames) {
    if (frame.frameType !== "LIGHT") continue;
    const key = `${frame.filter}|${exposureKey(frame.exposureSeconds)}`;
    const group = lightGroups.get(key) ?? [];
    group.push(frame);
    lightGroups.set(key, group);
  }

  const jobs: MosaicJob[] = [];
  const unresolved: MosaicFrame[] = [];
  for (const groupFrames of [...lightGroups.entries()].sort(([a], [b]) =>
    a.localeCompare(b)
  ).map(([, frames]) => frames)) {
    const clusters: {
      centerRaDeg: number;
      centerDecDeg: number;
      frames: MosaicFrame[];
    }[] = [];

    for (const light of groupFrames) {
      if (light.rightAscensionDeg === null || light.declinationDeg === null) {
        unresolved.push(light);
        continue;
      }

      let bestCluster: (typeof clusters)[number] | null = null;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (const candidate of clusters) {
        const distance = angularSeparationArcmin(
          light.rightAscensionDeg,
          light.declinationDeg,
          candidate.centerRaDeg,
          candidate.centerDecDeg
        );
        const anchor = candidate.frames[0];
        const name = numberedPanelName(light.object);
        const anchorName = numberedPanelName(anchor.object);
        if (name && anchorName && name !== anchorName) continue;
        let admissible = distance <= POINTING_TOLERANCE_ARCMIN;
        if (!admissible && name && name === anchorName) {
          const limit =
            NAMED_PANEL_DRIFT_FRACTION *
            Math.min(groupingShortFieldArcmin(light), groupingShortFieldArcmin(anchor));
          const anchorDistance =
            anchor.rightAscensionDeg === null || anchor.declinationDeg === null
              ? Number.POSITIVE_INFINITY
              : angularSeparationArcmin(
                  light.rightAscensionDeg,
                  light.declinationDeg,
                  anchor.rightAscensionDeg,
                  anchor.declinationDeg
                );
          admissible = limit > 0 && anchorDistance <= limit && distance <= limit;
        }
        if (admissible && distance < bestDistance) {
          bestDistance = distance;
          bestCluster = candidate;
        }
      }

      if (!bestCluster) {
        bestCluster = {
          centerRaDeg: light.rightAscensionDeg,
          centerDecDeg: light.declinationDeg,
          frames: [],
        };
        clusters.push(bestCluster);
      }
      bestCluster.frames.push(light);
      updateClusterCenter(bestCluster);
    }

    clusters.sort((a, b) =>
      a.centerRaDeg !== b.centerRaDeg
        ? a.centerRaDeg - b.centerRaDeg
        : a.centerDecDeg - b.centerDecDeg
    );
    clusters.forEach((cluster, index) => {
      const reference = cluster.frames[0];
      jobs.push({
        jobId: `${reference.filter}_${exposureKey(reference.exposureSeconds)}S_P${index + 1}`,
        filter: reference.filter,
        exposureSeconds: reference.exposureSeconds,
        centerRaDeg: cluster.centerRaDeg,
        centerDecDeg: cluster.centerDecDeg,
        lightFrames: cluster.frames.length,
        lightPaths: cluster.frames.map((f) => f.path),
        objectNames: [...new Set(cluster.frames.map((f) => f.object).filter(Boolean))],
      });
    });
  }
  return { jobs, unresolved };
}

/** Merge per-filter integration jobs that represent the same sky panel. */
function panelsFromJobs(jobs: MosaicJob[]): MosaicProjectPanel[] {
  interface Accum {
    row: number | null;
    col: number | null;
    frames: number;
    seconds: number;
    filters: Map<string, { frames: number; seconds: number }>;
    jobs: string[];
    x: number;
    y: number;
    z: number;
    coordinateCount: number;
  }

  const panels = new Map<string, Accum>();
  const skyPanels: { key: string; ra: number; dec: number }[] = [];

  for (const job of jobs) {
    let position: { row: number; col: number } | null = null;
    for (const candidate of [...job.objectNames, ...job.lightPaths.map((p) => path.basename(p, path.extname(p)))]) {
      position = panelPosition(candidate);
      if (position) break;
    }

    let key: string;
    if (position) {
      key = `grid:${position.row}-${position.col}`;
    } else {
      let nearest: { key: string; distance: number } | null = null;
      if (job.centerRaDeg !== null && job.centerDecDeg !== null) {
        for (const panel of skyPanels) {
          const distance = angularSeparationArcmin(
            job.centerRaDeg,
            job.centerDecDeg,
            panel.ra,
            panel.dec
          );
          if (distance <= POINTING_TOLERANCE_ARCMIN && (!nearest || distance < nearest.distance))
            nearest = { key: panel.key, distance };
        }
      }
      key = nearest?.key ?? `sky:${skyPanels.length + 1}`;
    }

    let panel = panels.get(key);
    if (!panel) {
      panel = {
        row: position?.row ?? null,
        col: position?.col ?? null,
        frames: 0,
        seconds: 0,
        filters: new Map(),
        jobs: [],
        x: 0,
        y: 0,
        z: 0,
        coordinateCount: 0,
      };
      panels.set(key, panel);
      if (job.centerRaDeg !== null && job.centerDecDeg !== null)
        skyPanels.push({ key, ra: job.centerRaDeg, dec: job.centerDecDeg });
    }
    if (position && panel.row === null) {
      panel.row = position.row;
      panel.col = position.col;
    }

    const seconds = (job.exposureSeconds ?? 0) * job.lightFrames;
    panel.frames += job.lightFrames;
    panel.seconds += seconds;
    panel.jobs.push(job.jobId);
    const filter = panel.filters.get(job.filter) ?? { frames: 0, seconds: 0 };
    filter.frames += job.lightFrames;
    filter.seconds += seconds;
    panel.filters.set(job.filter, filter);

    if (job.centerRaDeg !== null && job.centerDecDeg !== null) {
      const ra = (job.centerRaDeg * Math.PI) / 180;
      const dec = (job.centerDecDeg * Math.PI) / 180;
      panel.x += Math.cos(dec) * Math.cos(ra);
      panel.y += Math.cos(dec) * Math.sin(ra);
      panel.z += Math.sin(dec);
      panel.coordinateCount++;
    }
  }

  return [...panels.entries()]
    .map(([key, panel]) => {
      const length = Math.sqrt(panel.x ** 2 + panel.y ** 2 + panel.z ** 2);
      const hasCenter = panel.coordinateCount > 0 && length > 0;
      return {
        key,
        label: panel.row !== null && panel.col !== null ? `${panel.col}-${panel.row}` : key.replace(/^sky:/, "P"),
        row: panel.row,
        col: panel.col,
        centerRaDeg: hasCenter
          ? (((Math.atan2(panel.y, panel.x) * 180) / Math.PI) + 360) % 360
          : null,
        centerDecDeg: hasCenter ? (Math.asin(panel.z / length) * 180) / Math.PI : null,
        frames: panel.frames,
        seconds: panel.seconds,
        filters: [...panel.filters.entries()]
          .map(([filter, f]) => ({ filter, frames: f.frames, seconds: f.seconds }))
          .sort((a, b) => b.seconds - a.seconds),
        jobs: panel.jobs.sort(),
      } satisfies MosaicProjectPanel;
    })
    .sort((a, b) =>
      a.row !== null && b.row !== null
        ? a.row - b.row || (a.col ?? 0) - (b.col ?? 0)
        : a.label.localeCompare(b.label, undefined, { numeric: true })
    );
}

async function* walkFiles(dir: string, errors: string[]): AsyncGenerator<string> {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (error) {
    errors.push(`${dir}: ${error instanceof Error ? error.message : String(error)}`);
    return;
  }
  for (const entry of entries) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walkFiles(p, errors);
    else if (FITS_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) yield p;
  }
}

async function discoverMosaicDirectories(root: string, errors: string[]) {
  const astrohogProjects: string[] = [];
  const rawProjects: string[] = [];

  function isRawMosaicName(name: string) {
    const lower = name.toLowerCase();
    return lower.startsWith("mosaic -") || lower.startsWith("mosiac -");
  }

  async function visit(dir: string, depth: number) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      errors.push(`${dir}: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }

    if (depth > 0 && entries.some((e) => e.isFile() && e.name === "astrohog-project.json")) {
      astrohogProjects.push(dir);
      return; // generated trees are large; their raw source folders are scanned separately
    }
    if (depth > 0 && isRawMosaicName(path.basename(dir))) {
      rawProjects.push(dir);
      return;
    }
    if (depth >= MAX_PROJECT_DEPTH) return;
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (/^(node_modules|\.git|\.idea)$/i.test(entry.name)) continue;
      await visit(path.join(dir, entry.name), depth + 1);
    }
  }

  await visit(root, 0);
  return { astrohogProjects, rawProjects };
}

async function loadFrameCache(root: string): Promise<Map<string, CachedMosaicFrame>> {
  try {
    const raw = await fs.readFile(path.join(root, CACHE_FILE), "utf8");
    const parsed = JSON.parse(raw) as CacheFileShape;
    if (parsed.version !== CACHE_VERSION) return new Map();
    return new Map(Object.entries(parsed.files ?? {}));
  } catch {
    return new Map();
  }
}

async function saveFrameCache(root: string, files: Map<string, CachedMosaicFrame>) {
  try {
    const payload: CacheFileShape = {
      version: CACHE_VERSION,
      files: Object.fromEntries(files),
    };
    const target = path.join(root, CACHE_FILE);
    const tmp = `${target}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(payload));
    await fs.rename(tmp, target);
  } catch {
    // cache failure is non-fatal
  }
}

function frameFromCache(entry: CachedMosaicFrame): MosaicFrame {
  return { ...entry, bytes: entry.size };
}

async function scanRawMosaicFolder(
  dir: string,
  cache: Map<string, CachedMosaicFrame>,
  errors: string[]
) {
  const files: string[] = [];
  for await (const file of walkFiles(dir, errors)) files.push(file);
  files.sort(); // match AstroHog's deterministic uniqueSorted input order

  const frames: MosaicFrame[] = [];
  let next = 0;
  async function worker() {
    while (next < files.length) {
      const file = files[next++];
      const stat = await fs.stat(file).catch(() => null);
      if (!stat) continue;

      let entry = cache.get(file);
      if (!entry || entry.mtimeMs !== stat.mtimeMs || entry.size !== stat.size) {
        const header = await parseFitsHeader(file);
        let frameType = normalizeFrameType(header?.imageTyp);
        // Some acquisition tools omit IMAGETYP. Their light naming is still
        // unambiguous, while calibration names are deliberately not inferred.
        if (frameType === "UNKNOWN" && /^light[\s_-]/i.test(path.basename(file)))
          frameType = "LIGHT";
        const focal = header?.focalMm ?? 0;
        const pixel = header?.pixelMicrons ?? 0;
        const headerObject = cleanedToken(header?.object);
        const object =
          !headerObject || /^(unknown|none|null|n\/a|-)$/i.test(headerObject)
            ? path.basename(file, path.extname(file))
            : headerObject;
        entry = {
          path: canonicalPath(file),
          object,
          frameType,
          filter: normalizeFilter(header?.filter),
          exposureSeconds: header?.exptime ?? null,
          width: header?.width ?? null,
          height: header?.height ?? null,
          rightAscensionDeg: header?.rightAscensionDeg ?? null,
          declinationDeg: header?.declinationDeg ?? null,
          groupingScaleArcsec:
            focal > 0 && pixel > 0
              ? Math.round(((206.264806247 * pixel) / focal) * 1000) / 1000
              : 0,
          dateObs: header?.dateObs ?? "",
          mtimeMs: stat.mtimeMs,
          size: stat.size,
        };
      }
      cache.set(file, entry);
      if (entry.frameType === "LIGHT") frames.push(frameFromCache(entry));
    }
  }
  await Promise.all(Array.from({ length: SCAN_CONCURRENCY }, () => worker()));
  return frames;
}

function projectNameFromDir(dir: string) {
  return path
    .basename(dir)
    .replace(/\s*mosaic project folder\s*$/i, "")
    .replace(/^(?:mosaic|mosiac)\s*-\s*/i, "")
    .trim();
}

function projectId(root: string, dir: string) {
  return crypto.createHash("sha1").update(pathKey(relToRoot(root, dir))).digest("hex").slice(0, 12);
}

function summarizeGrid(panels: MosaicProjectPanel[]) {
  const gridded = panels.filter((p) => p.row !== null && p.col !== null);
  const gridRows = gridded.length ? Math.max(...gridded.map((p) => p.row ?? 0)) : 0;
  const gridCols = gridded.length ? Math.max(...gridded.map((p) => p.col ?? 0)) : 0;
  const missingPanels = gridRows * gridCols - gridded.length;
  return { gridRows, gridCols, missingPanels: Math.max(0, missingPanels) };
}

async function findMaps(root: string, projectDir: string): Promise<MosaicProjectMap[]> {
  const mapsDir = path.join(projectDir, "maps");
  let entries;
  try {
    entries = await fs.readdir(mapsDir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((e) => e.isFile() && IMAGE_EXTENSIONS.has(path.extname(e.name).toLowerCase()))
    .map((e) => {
      const depth = /^PanelDepth_(.+)\.[^.]+$/i.exec(e.name);
      const framing = /^FramingPreview\./i.test(e.name);
      return {
        label: framing ? "Framing preview" : depth ? `Panel depth ${depth[1]}` : e.name,
        path: relToRoot(root, path.join(mapsDir, e.name)),
        kind: framing ? ("framing" as const) : ("panel-depth" as const),
        filter: depth?.[1] ?? null,
      };
    })
    .sort((a, b) =>
      a.kind === b.kind
        ? a.label.localeCompare(b.label)
        : a.kind === "framing"
          ? -1
          : 1
    );
}

interface AstroHogJobShape {
  jobId?: string;
  filter?: string;
  exposureSeconds?: number;
  centerRaDeg?: number | null;
  centerDecDeg?: number | null;
  lightFrames?: number;
  lightPaths?: string[];
  status?: string;
}

interface AstroHogFrameShape {
  path?: string;
  object?: string;
  dateObs?: string;
}

interface AstroHogProjectShape {
  sourceRoots?: string[];
  integrationPlan?: AstroHogJobShape[];
  frames?: AstroHogFrameShape[];
}

async function scanAstrohogProject(root: string, dir: string, errors: string[]) {
  const projectFile = path.join(dir, "astrohog-project.json");
  let manifest: AstroHogProjectShape;
  try {
    manifest = JSON.parse(await fs.readFile(projectFile, "utf8")) as AstroHogProjectShape;
  } catch (error) {
    errors.push(`${projectFile}: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }

  const frameObjects = new Map<string, AstroHogFrameShape>();
  for (const frame of manifest.frames ?? []) {
    if (frame.path) frameObjects.set(pathKey(frame.path), frame);
  }

  const jobs: MosaicJob[] = (manifest.integrationPlan ?? [])
    .filter((job) => (job.lightFrames ?? 0) > 0 && Array.isArray(job.lightPaths))
    .map((job, index) => ({
      jobId: job.jobId ?? `P${index + 1}`,
      filter: normalizeFilter(job.filter),
      exposureSeconds: job.exposureSeconds ?? null,
      centerRaDeg: job.centerRaDeg ?? null,
      centerDecDeg: job.centerDecDeg ?? null,
      lightFrames: job.lightFrames ?? job.lightPaths?.length ?? 0,
      lightPaths: job.lightPaths ?? [],
      objectNames: [
        ...new Set(
          (job.lightPaths ?? [])
            .map((p) => frameObjects.get(pathKey(p))?.object)
            .filter((v): v is string => Boolean(v))
        ),
      ],
    }));

  const panels = panelsFromJobs(jobs);
  const uniquePaths = [...new Set(jobs.flatMap((j) => j.lightPaths))];
  const stats = await Promise.all(uniquePaths.map((p) => fs.stat(p).catch(() => null)));
  const totalBytes = stats.reduce((sum, s) => sum + (s?.size ?? 0), 0);
  const totalFrames = jobs.reduce((sum, j) => sum + j.lightFrames, 0);
  const totalSeconds = jobs.reduce(
    (sum, j) => sum + j.lightFrames * (j.exposureSeconds ?? 0),
    0
  );
  const dates = jobs
    .flatMap((j) => j.lightPaths)
    .map((p) => frameObjects.get(pathKey(p))?.dateObs?.slice(0, 10))
    .filter((d): d is string => Boolean(d))
    .sort();
  const warnings: string[] = [];
  const unresolved = (manifest.integrationPlan ?? []).filter((j) => j.status === "NEEDS_COORDINATES");
  if (unresolved.length) warnings.push(`${unresolved.length} integration group(s) are missing coordinates`);
  const grid = summarizeGrid(panels);

  return {
    project: {
      id: projectId(root, dir),
      name: projectNameFromDir(dir),
      path: relToRoot(root, dir),
      source: "astrohog" as const,
      scannedAt: new Date().toISOString(),
      totalFrames,
      totalSeconds,
      totalBytes,
      lastImagedAt: dates.at(-1) ?? null,
      panels,
      imagedPanels: panels.length,
      missingPanels: grid.missingPanels,
      gridRows: grid.gridRows,
      gridCols: grid.gridCols,
      maps: await findMaps(root, dir),
      warnings,
    },
    sourceRoots: (manifest.sourceRoots ?? []).map((p) => pathKey(p)),
  };
}

function rawProjectFromFrames(
  root: string,
  dir: string,
  frames: MosaicFrame[],
  jobs: MosaicJob[],
  unresolved: MosaicFrame[]
): MosaicProject {
  const panels = panelsFromJobs(jobs);
  const grid = summarizeGrid(panels);
  const dates = frames
    .map((f) => f.dateObs.slice(0, 10))
    .filter(Boolean)
    .sort();
  const warnings: string[] = [];
  if (unresolved.length) warnings.push(`${unresolved.length} light frame(s) are missing pointing coordinates`);
  if (!frames.length) warnings.push("No light frames with readable FITS metadata were found");

  return {
    id: projectId(root, dir),
    name: projectNameFromDir(dir),
    path: relToRoot(root, dir),
    source: "raw",
    scannedAt: new Date().toISOString(),
    totalFrames: frames.length,
    totalSeconds: frames.reduce((sum, f) => sum + (f.exposureSeconds ?? 0), 0),
    totalBytes: frames.reduce((sum, f) => sum + f.bytes, 0),
    lastImagedAt: dates.at(-1) ?? null,
    panels,
    imagedPanels: panels.length,
    missingPanels: grid.missingPanels,
    gridRows: grid.gridRows,
    gridCols: grid.gridCols,
    maps: [],
    warnings,
  };
}

/** Discover mosaic projects under the FITS scan root and reconstruct their sky panels. */
export async function scanMosaicProjects(root: string): Promise<MosaicScanResult> {
  const errors: string[] = [];
  const { astrohogProjects, rawProjects } = await discoverMosaicDirectories(root, errors);
  const projects: MosaicProject[] = [];
  const claimedRawRoots = new Set<string>();

  for (const dir of astrohogProjects) {
    const scanned = await scanAstrohogProject(root, dir, errors);
    if (!scanned) continue;
    projects.push(scanned.project);
    for (const source of scanned.sourceRoots) claimedRawRoots.add(source);
  }

  const cache = await loadFrameCache(root);
  for (const dir of rawProjects) {
    // AstroHog projects already contain exact integration-plan clusters for
    // their input roots, so do not duplicate those inputs as raw projects.
    if (claimedRawRoots.has(pathKey(dir))) continue;
    const frames = await scanRawMosaicFolder(dir, cache, errors);
    const { jobs, unresolved } = clusterLights(frames);
    projects.push(rawProjectFromFrames(root, dir, frames, jobs, unresolved));
  }
  await saveFrameCache(root, cache);

  projects.sort((a, b) => b.totalSeconds - a.totalSeconds);
  return {
    scannedAt: new Date().toISOString(),
    root,
    projects,
    errors,
  };
}
