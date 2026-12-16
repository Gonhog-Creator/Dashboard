"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFinanceSettings } from "./finance-settings";

/** Finance-wide settings — chart defaults shared across all tabs. */
export function SettingsPanel() {
  const { startDate, saveStartDate, loaded } = useFinanceSettings();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const value = draft ?? startDate ?? "";
  const dirty = draft != null && draft.trim() !== (startDate ?? "");

  async function save() {
    setSaving(true);
    setMsg(null);
    const ok = await saveStartDate(value);
    setSaving(false);
    if (ok) {
      setDraft(null);
      setMsg("Saved");
    } else {
      setMsg("Save failed — try again");
    }
  }

  return (
    <div className="grid max-w-xl gap-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-muted-foreground">
            Chart start date
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="grid gap-2">
            <Label htmlFor="settings-start-date">Hard start date</Label>
            <Input
              id="settings-start-date"
              type="date"
              value={value}
              onChange={(e) => setDraft(e.target.value)}
              disabled={!loaded}
            />
            <p className="text-xs text-muted-foreground">
              Everything before this date is hidden from all finance charts
              (net worth, portfolio value, cashflow). Acts as a floor — the
              range pickers can still narrow the view further. Leave empty to
              show all history.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {startDate && (
              <Button
                variant="outline"
                onClick={() => setDraft("")}
                disabled={saving}
              >
                Clear
              </Button>
            )}
            <Button onClick={save} disabled={saving || !dirty}>
              {saving ? "Saving…" : "Save"}
            </Button>
            {msg && (
              <span className="text-xs text-muted-foreground">{msg}</span>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
