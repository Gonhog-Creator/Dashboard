"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  GridLayout,
  useContainerWidth,
  type Layout,
  type LayoutItem,
} from "react-grid-layout";
import { Check, Columns3, Minus, Pencil, Plus, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Widget } from "@/components/layout/Widget";
import { Clock } from "@/components/Clock";
import {
  QuickLinks,
  DEFAULT_LINKS,
  type Link,
} from "@/components/QuickLinks";
import { TonightPanel } from "@/components/astro/TonightPanel";
import {
  TargetList,
  type TargetListData,
} from "@/components/astro/TargetList";
import {
  NeedsUpdateList,
  type NeedsUpdateResponse,
} from "@/components/astro/NeedsUpdateList";
import {
  AgendaView,
  type AgendaData,
} from "@/components/calendar/AgendaView";
import { TaskList, type TaskItem } from "@/components/tasks/TaskList";
import { ReportList, type Report } from "@/components/reports/ReportList";
import { SystemMonitor } from "@/components/SystemMonitor";
import { HealthStrip } from "@/components/HealthStrip";
import { ImmichWidget } from "@/components/ImmichWidget";
import {
  FinanceWidget,
  type FinanceWidgetData,
} from "@/components/finance/FinanceWidget";
import {
  CocWidget,
  type CocWidgetData,
} from "@/components/coc/CocWidget";
import {
  FitnessWidget,
  type FitnessWidgetData,
} from "@/components/fitness/FitnessWidget";
import { RefreshTile } from "@/components/RefreshTile";
import { cn } from "@/lib/utils";
import type { TonightConditions } from "@/types";
import type { SysData } from "@/lib/system";

/** Server-rendered snapshots passed to each widget — null means "fetch on mount". */
export interface DashboardData {
  tonight: TonightConditions | null;
  agenda: AgendaData | null;
  tasks: TaskItem[] | null;
  targets: TargetListData | null;
  report: Report[] | null;
  needsUpdate: NeedsUpdateResponse | null;
  system: SysData | null;
  links: Link[] | null;
  finance: FinanceWidgetData | null;
  coc: CocWidgetData | null;
  fitness: FitnessWidgetData | null;
}

import "react-grid-layout/css/styles.css";

const ROW_HEIGHT = 40;
const MARGIN = 16;
const MIN_COLS = 1;
const MAX_COLS = 12;
const DEFAULT_COLS = 6;

/** Lets tile content scroll vertically when the tile is shrunk below content height. */
const SCROLL = "min-h-0 overflow-y-auto";

interface WidgetDef {
  minW: number;
  minH: number;
  render: (data: DashboardData) => ReactNode;
}

const WIDGETS: Record<string, WidgetDef> = {
  now: {
    minW: 1,
    minH: 2,
    render: () => (
      <Widget title="Now" className="h-full" contentClassName={SCROLL}>
        <Clock />
      </Widget>
    ),
  },
  tonight: {
    minW: 2,
    minH: 4,
    render: (d) => (
      <TonightPanel
        className="h-full"
        showMap={false}
        contentClassName={SCROLL}
        initialData={d.tonight}
      />
    ),
  },
  agenda: {
    minW: 1,
    minH: 3,
    render: (d) => (
      <Widget title="Agenda" className="h-full" contentClassName={SCROLL}>
        <AgendaView days={2} initialData={d.agenda} />
      </Widget>
    ),
  },
  tasks: {
    minW: 1,
    minH: 3,
    render: (d) => (
      <Widget title="Tasks" className="h-full" contentClassName={SCROLL}>
        <TaskList
          filter="done=false"
          emptyText="All clear."
          initialTasks={d.tasks}
        />
      </Widget>
    ),
  },
  targets: {
    minW: 2,
    minH: 4,
    render: (d) => (
      <Widget
        title="Top targets tonight"
        className="h-full"
        contentClassName={SCROLL}
      >
        <TargetList limit={5} initialData={d.targets} />
      </Widget>
    ),
  },
  report: {
    minW: 1,
    minH: 3,
    render: (d) => (
      <Widget title="Latest report" className="h-full" contentClassName={SCROLL}>
        <ReportList limit={3} initialReports={d.report} />
      </Widget>
    ),
  },
  needsUpdate: {
    minW: 1,
    minH: 3,
    render: (d) => (
      <Widget
        title="Needs website update"
        className="h-full"
        contentClassName={SCROLL}
      >
        <NeedsUpdateList limit={5} initialData={d.needsUpdate} />
      </Widget>
    ),
  },
  system: {
    minW: 1,
    minH: 3,
    render: (d) => (
      <Widget title="System" className="h-full" contentClassName={SCROLL}>
        <SystemMonitor initialData={d.system} />
      </Widget>
    ),
  },
  links: {
    minW: 1,
    minH: 2,
    render: (d) => (
      <Widget title="Quick links" className="h-full" contentClassName={SCROLL}>
        <QuickLinks links={d.links ?? DEFAULT_LINKS} />
      </Widget>
    ),
  },
  finance: {
    minW: 1,
    minH: 3,
    render: (d) => (
      <Widget title="Finance" className="h-full" contentClassName={SCROLL}>
        <FinanceWidget initialData={d.finance} />
      </Widget>
    ),
  },
  coc: {
    minW: 1,
    minH: 3,
    render: (d) => (
      <Widget title="Clash of Clans" className="h-full" contentClassName={SCROLL}>
        <CocWidget initialData={d.coc} />
      </Widget>
    ),
  },
  refresh: {
    minW: 1,
    minH: 3,
    render: () => (
      <Widget title="Refresh" className="h-full" contentClassName={SCROLL}>
        <RefreshTile />
      </Widget>
    ),
  },
  health: {
    minW: 2,
    minH: 2,
    render: () => (
      <Widget title="Pipeline health" className="h-full" contentClassName={SCROLL}>
        <HealthStrip />
      </Widget>
    ),
  },
  fitness: {
    minW: 1,
    minH: 2,
    render: (d) => (
      <Widget title="Health" className="h-full" contentClassName={SCROLL}>
        <FitnessWidget initialData={d.fitness} />
      </Widget>
    ),
  },
  immich: {
    minW: 1,
    minH: 2,
    render: () => (
      <Widget title="Immich" className="h-full" contentClassName={SCROLL}>
        <ImmichWidget />
      </Widget>
    ),
  },
};

/** Display names for the tile library — every registry key must have one. */
const WIDGET_LABELS: Record<string, string> = {
  now: "Clock",
  tonight: "Tonight's sky",
  agenda: "Agenda",
  tasks: "Tasks",
  targets: "Astro targets",
  report: "Reports",
  needsUpdate: "Needs update",
  system: "System monitor",
  links: "Quick links",
  finance: "Finance",
  coc: "Clash of Clans",
  refresh: "Refresh",
  health: "Pipeline health",
  fitness: "Health",
  immich: "Immich",
};

/** Default arrangement at 6 columns — 2 grid units = 1 of the old fixed columns. */
const DEFAULT_LAYOUT: LayoutItem[] = [
  { i: "now", x: 0, y: 0, w: 2, h: 4 },
  { i: "tonight", x: 2, y: 0, w: 4, h: 8 },
  { i: "agenda", x: 0, y: 4, w: 2, h: 8 },
  { i: "targets", x: 2, y: 8, w: 2, h: 8 },
  { i: "report", x: 4, y: 8, w: 2, h: 8 },
  { i: "tasks", x: 0, y: 12, w: 2, h: 8 },
  { i: "needsUpdate", x: 2, y: 16, w: 2, h: 8 },
  { i: "system", x: 4, y: 16, w: 2, h: 8 },
  { i: "links", x: 0, y: 20, w: 2, h: 4 },
  { i: "finance", x: 2, y: 24, w: 2, h: 4 },
  { i: "coc", x: 4, y: 24, w: 2, h: 4 },
  { i: "refresh", x: 0, y: 24, w: 2, h: 4 },
  { i: "fitness", x: 2, y: 28, w: 2, h: 3 },
  // Bottom by default so it never collides with tiles a user has already
  // positioned — drag it to the top in edit mode if you want it glanceable.
  { i: "health", x: 0, y: 31, w: 6, h: 2 },
  { i: "immich", x: 0, y: 33, w: 2, h: 3 },
];

export interface SavedLayout {
  cols: number;
  items: { i: string; x: number; y: number; w: number; h: number }[];
  /** Widget keys the user explicitly removed — they stay in the library
   *  instead of reappearing. New widget types (never seen, not removed)
   *  are auto-added at their default position so updates stay discoverable. */
  removed?: string[];
}

/** Reconcile the saved layout with the widget registry.
 *  - saved positions win per widget
 *  - removed tiles stay off the grid (in the library)
 *  - widgets never seen before (absent from both items and removed) appear
 *    at their default position so new tiles surface automatically */
function mergeLayout(saved: SavedLayout | null): {
  items: LayoutItem[];
  removed: string[];
} {
  const removed = new Set(saved?.removed ?? []);
  const savedItems = saved?.items ?? null;
  const items: LayoutItem[] = [];
  for (const def of DEFAULT_LAYOUT) {
    if (!WIDGETS[def.i]) continue;
    if (removed.has(def.i)) continue;
    const s = savedItems?.find((it) => it.i === def.i);
    if (s) {
      items.push({ i: def.i, x: s.x, y: s.y, w: s.w, h: s.h });
    } else {
      items.push({ ...def });
    }
  }
  // Positions for widgets not in DEFAULT_LAYOUT (future non-default tiles)
  for (const s of savedItems ?? []) {
    if (items.some((it) => it.i === s.i) || removed.has(s.i) || !WIDGETS[s.i])
      continue;
    items.push({ i: s.i, x: s.x, y: s.y, w: s.w, h: s.h });
  }
  return { items, removed: [...removed] };
}

export function DashboardGrid({
  initial,
  data,
}: {
  initial: SavedLayout | null;
  data: DashboardData;
}) {
  const [cols, setCols] = useState(() =>
    initial && initial.cols >= MIN_COLS && initial.cols <= MAX_COLS
      ? initial.cols
      : DEFAULT_COLS
  );
  const [layout, setLayout] = useState<LayoutItem[]>(() =>
    mergeLayout(initial).items
  );
  const [removedTiles, setRemovedTiles] = useState<string[]>(
    () => initial?.removed ?? []
  );
  const [editing, setEditing] = useState(false);
  // Container width is measured after mount — gate rendering on `mounted`.
  const { width, containerRef, mounted } = useContainerWidth();
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const gridLayout = useMemo(
    () =>
      layout.map((l) => ({
        ...l,
        minW: WIDGETS[l.i]?.minW ?? 1,
        minH: WIDGETS[l.i]?.minH ?? 1,
      })),
    [layout]
  );

  function persist(
    nextCols: number,
    nextLayout: Layout | LayoutItem[],
    nextRemoved: string[] = removedTiles
  ) {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      fetch("/api/layout", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cols: nextCols,
          items: nextLayout.map(({ i, x, y, w, h }) => ({ i, x, y, w, h })),
          removed: nextRemoved,
        }),
      }).catch(() => {});
    }, 600);
  }

  /** Tiles sitting in the library — in the registry but not on the grid. */
  const libraryTiles = Object.keys(WIDGETS).filter(
    (k) => !layout.some((l) => l.i === k)
  );

  function removeTile(key: string) {
    const nextLayout = layout.filter((l) => l.i !== key);
    const nextRemoved = [...new Set([...removedTiles, key])];
    setLayout(nextLayout);
    setRemovedTiles(nextRemoved);
    persist(cols, nextLayout, nextRemoved);
  }

  function addTile(key: string) {
    const def = DEFAULT_LAYOUT.find((d) => d.i === key);
    const bottom = layout.reduce((m, l) => Math.max(m, l.y + l.h), 0);
    const spec = WIDGETS[key];
    const item: LayoutItem = {
      i: key,
      x: 0,
      y: bottom,
      w: def?.w ?? Math.min(spec?.minW ?? 2, cols),
      h: def?.h ?? spec?.minH ?? 3,
    };
    const nextLayout = [...layout, item];
    const nextRemoved = removedTiles.filter((k) => k !== key);
    setLayout(nextLayout);
    setRemovedTiles(nextRemoved);
    persist(cols, nextLayout, nextRemoved);
  }

  function changeCols(next: number) {
    const c = Math.max(MIN_COLS, Math.min(MAX_COLS, next));
    setCols(c);
    setLayout((prev) => {
      const fitted = prev.map((l) => {
        const w = Math.min(l.w, c);
        return { ...l, w, x: Math.min(l.x, c - w) };
      });
      persist(c, fitted);
      return fitted;
    });
  }

  function reset() {
    const fresh = DEFAULT_LAYOUT.map((l) => ({ ...l }));
    setCols(DEFAULT_COLS);
    setLayout(fresh);
    setRemovedTiles([]);
    persist(DEFAULT_COLS, fresh, []);
  }

  // Display-only mobile adaptation: below ~640px the configured multi-column
  // arrangement is unreadable (~50px tiles). Render full-width tiles stacked
  // in vertical order instead. This is purely presentational — editing and
  // persistence are disabled at this width so the desktop layout is never
  // overwritten by a phone-sized render.
  const narrow = width > 0 && width < 640;
  const displayLayout = useMemo(() => {
    if (!narrow) return gridLayout;
    return [...gridLayout]
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map((l) => ({ ...l, x: 0, w: 1 }));
  }, [gridLayout, narrow]);

  return (
    <div>
      <div className="mb-3 flex h-8 items-center justify-end gap-2">
        {editing && !narrow ? (
          <>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Columns3 className="size-3.5" />
              <Button
                size="icon"
                variant="outline"
                className="size-7"
                onClick={() => changeCols(cols - 1)}
                disabled={cols <= MIN_COLS}
                aria-label="Fewer columns"
              >
                <Minus />
              </Button>
              <span className="w-5 text-center tabular-nums">{cols}</span>
              <Button
                size="icon"
                variant="outline"
                className="size-7"
                onClick={() => changeCols(cols + 1)}
                disabled={cols >= MAX_COLS}
                aria-label="More columns"
              >
                <Plus />
              </Button>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={libraryTiles.length === 0}
                  />
                }
              >
                <Plus /> Add tile
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {libraryTiles.map((k) => (
                  <DropdownMenuItem key={k} onClick={() => addTile(k)}>
                    {WIDGET_LABELS[k] ?? k}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button size="sm" variant="outline" onClick={reset}>
              <RotateCcw /> Reset
            </Button>
            <Button size="sm" onClick={() => setEditing(false)}>
              <Check /> Done
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => setEditing(true)}
          >
            <Pencil /> Customize
          </Button>
        )}
      </div>

      <div ref={containerRef}>
        {mounted && (
          <GridLayout
            className="layout"
            width={width}
            layout={displayLayout}
            gridConfig={{
              cols: narrow ? 1 : cols,
              rowHeight: ROW_HEIGHT,
              margin: [MARGIN, MARGIN],
            }}
            dragConfig={{
              enabled: editing && !narrow,
              cancel: "input,textarea,select,a,button",
            }}
            resizeConfig={{ enabled: editing && !narrow }}
            onLayoutChange={(l) => {
              if (narrow) return; // display-only stacking — never persist
              setLayout([...l]);
              persist(cols, l);
            }}
          >
            {displayLayout.map((l) => (
              <div key={l.i} className={cn(editing && "tile-editing")}>
                {editing && !narrow && (
                  <button
                    type="button"
                    onClick={() => removeTile(l.i)}
                    aria-label={`Remove ${WIDGET_LABELS[l.i] ?? l.i} tile`}
                    className="absolute right-1 top-1 z-20 flex size-5 items-center justify-center rounded-full border border-border bg-background/90 text-muted-foreground shadow-sm hover:bg-destructive hover:text-destructive-foreground transition-colors"
                  >
                    <X className="size-3" />
                  </button>
                )}
                {WIDGETS[l.i].render(data)}
              </div>
            ))}
          </GridLayout>
        )}
      </div>
    </div>
  );
}
