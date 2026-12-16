"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Image as ImageIcon,
  Layers,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { MosaicProject, MosaicScanResult } from "@/types";
import { cn } from "@/lib/utils";

function fmtHours(seconds: number) {
  const mins = Math.round(seconds / 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function fmtGB(bytes: number) {
  return `${(bytes / 1e9).toFixed(1)}GB`;
}

function artifactSrc(rel: string, w?: number) {
  const params = new URLSearchParams({ path: rel, format: "png" });
  if (w) params.set("w", String(w));
  return `/api/astro/image?${params.toString()}`;
}

export function MosaicLibrary() {
  const [data, setData] = useState<MosaicScanResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<MosaicProject | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/astro/mosaics");
    if (!res.ok) throw new Error(`Mosaic scan failed (${res.status})`);
    const next = (await res.json()) as MosaicScanResult;
    setData(next);
    setLoading(false);
    return next;
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      load().catch((error) => {
        setLoading(false);
        toast.error(error instanceof Error ? error.message : "Mosaic scan failed");
      });
    });
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/astro/mosaics", { method: "POST" });
      if (!res.ok) throw new Error(`Mosaic scan failed (${res.status})`);
      const next = (await res.json()) as MosaicScanResult;
      setData(next);
      toast.success(`Found ${next.projects.length} mosaic projects`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Mosaic scan failed");
    } finally {
      setRefreshing(false);
    }
  }

  const projects = data?.projects ?? [];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">
          {projects.length} mosaic project{projects.length === 1 ? "" : "s"}
          {data?.errors.length ? ` · ${data.errors.length} scan warning(s)` : ""}
        </span>
        <Button
          size="sm"
          variant="secondary"
          className="ml-auto"
          onClick={refresh}
          disabled={refreshing}
        >
          <RefreshCw className={refreshing ? "size-3.5 animate-spin" : "size-3.5"} />
          {refreshing ? "Scanning…" : "Rescan mosaics"}
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Scanning mosaic folders…</p>
      ) : projects.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No folders named “Mosaic - …” and no AstroHog project folders were found
          under the FITS scan root.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onOpen={() => setSelected(project)}
            />
          ))}
        </div>
      )}

      <MosaicDetail
        key={selected?.id ?? "none"}
        project={selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

function ProjectCard({
  project,
  onOpen,
}: {
  project: MosaicProject;
  onOpen: () => void;
}) {
  const preview = project.maps[0] ?? null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group overflow-hidden rounded-lg border border-border bg-card text-left transition hover:border-ring/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative flex h-44 items-center justify-center overflow-hidden bg-[#101820]">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={artifactSrc(preview.path, 720)}
            alt={`${project.name} ${preview.label}`}
            className="size-full object-contain transition-transform duration-300 group-hover:scale-[1.015]"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <ImageIcon className="size-7" />
            <span className="text-xs">No pipeline map yet</span>
          </div>
        )}
        <span className="absolute right-2 top-2 rounded-full bg-background/75 p-1.5 text-muted-foreground opacity-0 backdrop-blur transition group-hover:opacity-100">
          <ArrowUpRight className="size-3.5" />
        </span>
      </div>
      <div className="flex flex-col gap-2 p-3">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold">{project.name}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {project.imagedPanels}/{project.imagedPanels + project.missingPanels} panels imaged
            </p>
          </div>
          <Badge variant={project.source === "astrohog" ? "default" : "outline"} className="shrink-0">
            {project.source === "astrohog" ? "AstroHog" : "raw scan"}
          </Badge>
        </div>
        <CoverageGrid project={project} compact />
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] tabular-nums text-muted-foreground">
          <span>{fmtHours(project.totalSeconds)}</span>
          <span>{project.totalFrames} frames</span>
          <span>{fmtGB(project.totalBytes)}</span>
          {project.lastImagedAt && (
            <span>last {new Date(`${project.lastImagedAt}T12:00:00`).toLocaleDateString()}</span>
          )}
        </div>
      </div>
    </button>
  );
}

function MosaicDetail({
  project,
  onClose,
}: {
  project: MosaicProject | null;
  onClose: () => void;
}) {
  const [mapPath, setMapPath] = useState<string | null>(project?.maps[0]?.path ?? null);
  const activeMap = project?.maps.find((m) => m.path === mapPath) ?? project?.maps[0] ?? null;

  return (
    <Dialog open={project !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto scrollbar-hidden sm:max-w-6xl">
        {project && (
          <>
            <DialogHeader>
              <DialogTitle>{project.name}</DialogTitle>
              <DialogDescription>
                {project.source === "astrohog"
                  ? "Panels from the saved AstroHog integration plan"
                  : "Panels reconstructed from FITS pointing headers"}
                {project.lastImagedAt ? ` · last imaged ${project.lastImagedAt}` : ""}
              </DialogDescription>
            </DialogHeader>

            {project.warnings.length > 0 && (
              <div className="flex items-start gap-2 rounded-md border border-yellow-500/30 bg-yellow-500/10 px-3 py-2 text-xs text-yellow-200">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>{project.warnings.join(" · ")}</span>
              </div>
            )}

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_270px]">
              <div className="min-w-0">
                {activeMap ? (
                  <div className="relative overflow-hidden rounded-md border border-border bg-[#101820]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={artifactSrc(activeMap.path, 1500)}
                      alt={`${project.name} ${activeMap.label}`}
                      className="max-h-[62vh] w-full object-contain"
                    />
                    <a
                      href={artifactSrc(activeMap.path)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open generated PNG"
                      className="absolute bottom-2 right-2 rounded-full bg-background/75 p-2 text-muted-foreground backdrop-blur transition hover:text-foreground"
                    >
                      <ArrowUpRight className="size-4" />
                    </a>
                  </div>
                ) : (
                  <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border text-muted-foreground">
                    <ImageIcon className="size-7" />
                    <p className="text-sm">No AstroHog map exists for this raw folder yet.</p>
                  </div>
                )}

                {project.maps.length > 1 && (
                  <div className="mt-2 flex gap-2 overflow-x-auto pb-1 scrollbar-hidden">
                    {project.maps.map((map) => (
                      <button
                        key={map.path}
                        type="button"
                        onClick={() => setMapPath(map.path)}
                        className={cn(
                          "w-32 shrink-0 overflow-hidden rounded-md border text-left transition",
                          map.path === activeMap?.path
                            ? "border-primary ring-1 ring-primary"
                            : "border-border hover:border-ring/60"
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={artifactSrc(map.path, 280)}
                          alt={map.label}
                          className="h-20 w-full bg-[#101820] object-contain"
                          loading="lazy"
                        />
                        <span className="block truncate px-1.5 py-1 text-[10px] text-muted-foreground">
                          {map.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex min-w-0 flex-col gap-3">
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <Stat label="Integration" value={fmtHours(project.totalSeconds)} />
                  <Stat label="Frames" value={String(project.totalFrames)} />
                  <Stat label="Size" value={fmtGB(project.totalBytes)} />
                </div>
                <div>
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Layers className="size-3.5" /> Coverage
                  </p>
                  <CoverageGrid project={project} />
                  {project.gridRows === 0 && (
                    <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
                      No numbered panel grid was found in the FITS object names, so
                      holes cannot be inferred beyond the observed pointings.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Schematic R-C coverage: solid cells are imaged, dashed cells are holes in the observed grid. */
function CoverageGrid({
  project,
  compact = false,
}: {
  project: MosaicProject;
  compact?: boolean;
}) {
  if (project.gridRows > 0 && project.gridCols > 0) {
    const byPosition = new Map(
      project.panels
        .filter((p) => p.row !== null && p.col !== null)
        .map((p) => [`${p.row}-${p.col}`, p])
    );
    const maxSeconds = Math.max(1, ...project.panels.map((p) => p.seconds));
    const cells = [];
    for (let row = 1; row <= project.gridRows; row++) {
      for (let col = 1; col <= project.gridCols; col++) {
        const panel = byPosition.get(`${row}-${col}`);
        cells.push(
          <div
            key={`${row}-${col}`}
            title={
              panel
                ? `${row}-${col}: ${panel.frames} frames, ${fmtHours(panel.seconds)}`
                : `${row}-${col}: no subs found`
            }
            className={cn(
              "rounded border tabular-nums",
              compact ? "px-1 py-0.5 text-[9px]" : "px-2 py-1.5 text-[11px]",
              panel
                ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-100"
                : "border-dashed border-red-400/35 bg-red-500/5 text-red-300/80"
            )}
            style={
              panel
                ? { backgroundColor: `rgba(16,185,129,${0.10 + 0.28 * (panel.seconds / maxSeconds)})` }
                : undefined
            }
          >
            <span className="font-medium">{col}-{row}</span>
            {!compact && (
              <span className="ml-1 text-[10px] opacity-80">
                {panel ? fmtHours(panel.seconds) : "empty"}
              </span>
            )}
          </div>
        );
      }
    }
    return (
      <div
        className={cn("grid", compact ? "gap-1" : "gap-1.5")}
        style={{ gridTemplateColumns: `repeat(${project.gridCols}, minmax(0, 1fr))` }}
      >
        {cells}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {project.panels.map((panel) => (
        <div
          key={panel.key}
          title={`${panel.frames} frames · ${fmtHours(panel.seconds)}`}
          className={cn(
            "rounded-md border border-emerald-400/30 bg-emerald-500/10 tabular-nums text-emerald-100",
            compact ? "px-1.5 py-0.5 text-[9px]" : "px-2 py-1 text-[11px]"
          )}
        >
          {panel.label} {!compact && <span className="opacity-75">{fmtHours(panel.seconds)}</span>}
        </div>
      ))}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted/50 px-2.5 py-2">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="truncate text-xs font-semibold tabular-nums">{value}</p>
    </div>
  );
}
