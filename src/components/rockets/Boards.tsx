"use client";

import { useState } from "react";
import { Check, GraduationCap, Lock, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { CERTS, CERT_TIERS, type Cert } from "./data";

// ------------------------------------------------------------------
// Boards — flight certification review. Answer real rocketry
// questions; the first correct answer banks the RD, and the
// explanation is shown either way. Wrong picks cost nothing but pride.
// ------------------------------------------------------------------

export function Boards({
  passed,
  nextMission,
  onAnswer,
}: {
  passed: Record<string, true>;
  nextMission: number;
  onAnswer: (cert: Cert, choice: number) => void;
}) {
  const [sel, setSel] = useState<Record<string, number>>({});
  const [reveal, setReveal] = useState<Record<string, "right" | "wrong">>({});

  const pick = (cert: Cert, choice: number) => {
    if (passed[cert.id] || nextMission < cert.needsStage) return;
    const correct = choice === cert.answer;
    setSel((s) => ({ ...s, [cert.id]: choice }));
    setReveal((r) => ({ ...r, [cert.id]: correct ? "right" : "wrong" }));
    onAnswer(cert, choice);
  };

  const totalPassed = CERTS.filter((c) => passed[c.id]).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <GraduationCap className="size-4 text-primary" />
        <h3 className="text-sm font-medium">Flight Certification Boards</h3>
        <span className="ml-auto text-[11px] text-muted-foreground font-mono">
          {totalPassed}/{CERTS.length}
        </span>
      </div>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        The review board asks real questions from propulsion, structures and flight
        dynamics. First correct answer banks the RD — the explanation is yours to
        keep either way, and wrong picks cost nothing but pride.
      </p>

      {CERT_TIERS.map(({ tier, label }) => {
        const certs = CERTS.filter((c) => c.tier === tier);
        const tierPassed = certs.filter((c) => passed[c.id]).length;
        return (
          <div key={tier} className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-semibold text-foreground/80">{label}</h4>
              <span className="text-[10px] text-muted-foreground font-mono">
                {tierPassed}/{certs.length}
              </span>
            </div>
            {certs.map((cert) => {
              const locked = nextMission < cert.needsStage;
              const done = !!passed[cert.id];
              const rev = reveal[cert.id];
              return (
                <div
                  key={cert.id}
                  className={cn(
                    "rounded-lg border p-3",
                    done
                      ? "border-aether-success/40 bg-aether-success/5"
                      : locked
                        ? "border-border/60 bg-card/60 opacity-60"
                        : rev === "wrong"
                          ? "border-destructive/40 bg-destructive/5"
                          : "border-border bg-card"
                  )}
                >
                  <div className="flex items-start gap-2 text-[12px] leading-snug">
                    <span className="mt-px shrink-0">
                      {done ? (
                        <Check className="size-3.5 text-aether-success" />
                      ) : locked ? (
                        <Lock className="size-3.5 text-muted-foreground" />
                      ) : (
                        <GraduationCap className="size-3.5 text-primary" />
                      )}
                    </span>
                    <span className="text-foreground/85">{cert.q}</span>
                    <span className="ml-auto shrink-0 text-[10px] text-muted-foreground font-mono">
                      {done ? "passed" : `+${cert.rewardRd} RD`}
                    </span>
                  </div>

                  {locked ? (
                    <p className="mt-1.5 pl-5 text-[10px] text-muted-foreground">
                      Requires reaching stage {cert.needsStage + 1}.
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-col gap-1 pl-5">
                      {cert.choices.map((choice, idx) => {
                        const chosen = sel[cert.id] === idx;
                        const show = done || rev;
                        const isAnswer = idx === cert.answer;
                        return (
                          <button
                            key={idx}
                            onClick={() => pick(cert, idx)}
                            disabled={done}
                            className={cn(
                              "rounded-md border px-2 py-1 text-left text-[11px] transition-colors",
                              done && isAnswer
                                ? "border-aether-success/40 bg-aether-success/10 text-foreground/80"
                                : show && chosen && isAnswer
                                  ? "border-aether-success/50 bg-aether-success/10"
                                  : show && chosen
                                    ? "border-destructive/50 bg-destructive/10"
                                    : "border-border bg-card hover:bg-accent/40",
                              done && "cursor-default"
                            )}
                          >
                            {choice}
                          </button>
                        );
                      })}
                      {(done || rev) && (
                        <p
                          className={cn(
                            "mt-1 flex items-start gap-1.5 rounded-md bg-black/20 px-2 py-1.5 text-[11px] leading-relaxed",
                            done || rev === "right"
                              ? "text-foreground/75"
                              : "text-foreground/75"
                          )}
                        >
                          {rev === "wrong" && !done && (
                            <X className="mt-0.5 size-3 shrink-0 text-destructive" />
                          )}
                          {(done || rev === "right") && (
                            <Check className="mt-0.5 size-3 shrink-0 text-aether-success" />
                          )}
                          {cert.explain}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
