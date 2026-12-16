"use client";

import { Check, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { MILESTONES, type Milestone, type MilestoneCtx } from "./data";

// ------------------------------------------------------------------
// Milestones — program achievements. Each pays flight-proven
// elements (VE) when its condition is met; claim to bank the reward.
// ------------------------------------------------------------------

export function Milestones({
  ctx,
  claimed,
  onClaim,
}: {
  ctx: MilestoneCtx;
  claimed: Record<string, true>;
  onClaim: (m: Milestone) => void;
}) {
  const claimable = MILESTONES.filter((m) => !claimed[m.id] && m.check(ctx));
  return (
    <div className="aether-panel relative rounded-xl border border-border p-4">
      <h2 className="aether-section-heading flex items-center gap-2">
        <Trophy className="size-4 text-aether-warning" /> Program Milestones
      </h2>
      {claimable.length > 0 && (
        <p className="mt-1 text-[10px] text-aether-warning">
          {claimable.length} milestone{claimable.length > 1 ? "s" : ""} ready to claim.
        </p>
      )}
      <div className="mt-2.5 flex flex-col gap-1.5">
        {MILESTONES.map((m) => {
          const done = !!claimed[m.id];
          const ready = !done && m.check(ctx);
          return (
            <button
              key={m.id}
              onClick={() => ready && onClaim(m)}
              disabled={done || !ready}
              className={cn(
                "flex items-center gap-2 rounded-lg border p-2 text-left text-[11px] transition-colors",
                done
                  ? "border-border/60 bg-card/50 opacity-55"
                  : ready
                    ? "border-aether-warning/40 bg-aether-warning/5 hover:bg-aether-warning/10"
                    : "border-border/60 bg-card/50 opacity-60"
              )}
            >
              <span
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-full border",
                  done
                    ? "border-aether-success/50 bg-aether-success/15 text-aether-success"
                    : ready
                      ? "border-aether-warning/60 text-aether-warning"
                      : "border-border text-transparent"
                )}
              >
                <Check className="size-3" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground/85">{m.name}</span>
                <span className="block text-[10px] text-muted-foreground">{m.desc}</span>
              </span>
              <span
                className={cn(
                  "shrink-0 font-mono text-[10px]",
                  ready ? "text-aether-warning" : "text-muted-foreground"
                )}
              >
                {done ? "claimed" : `+${m.rewardVe} VE`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
