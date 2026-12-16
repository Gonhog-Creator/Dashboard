"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

/** Shared finance settings — currently just the global chart start date.
 *  Fetched once per finance dashboard mount; saved via PATCH /api/settings. */
interface FinanceSettings {
  /** Hard floor date (YYYY-MM-DD) applied to all time-series charts, or null. */
  startDate: string | null;
  saveStartDate: (value: string) => Promise<boolean>;
  loaded: boolean;
}

const FinanceSettingsContext = createContext<FinanceSettings>({
  startDate: null,
  saveStartDate: async () => false,
  loaded: false,
});

export function useFinanceSettings() {
  return useContext(FinanceSettingsContext);
}

export function FinanceSettingsProvider({ children }: { children: ReactNode }) {
  const [startDate, setStartDate] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : {}))
      .then((s: Record<string, string>) => {
        setStartDate(s["finance.portfolioStartDate"] || null);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  async function saveStartDate(value: string): Promise<boolean> {
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ "finance.portfolioStartDate": value.trim() }),
      });
      if (res.ok) {
        setStartDate(value.trim() || null);
        return true;
      }
    } catch {
      // fall through
    }
    return false;
  }

  return (
    <FinanceSettingsContext.Provider value={{ startDate, saveStartDate, loaded }}>
      {children}
    </FinanceSettingsContext.Provider>
  );
}

/** Floor a range-picker cutoff with the global start date. */
export function floorCutoff(cutoff: string | null, startDate: string | null) {
  if (startDate && (!cutoff || startDate > cutoff)) return startDate;
  return cutoff;
}

/** True if a period string (YYYY-MM-DD or YYYY-MM) is at/after the floor. */
export function afterFloor(period: string, startDate: string | null): boolean {
  if (!startDate) return true;
  const full = period.length === 7 ? `${period}-01` : period;
  // Include the whole month/week if any part of it is past the floor:
  // a bucket starting before the floor but ending after should still show.
  return full >= startDate.slice(0, full.length) || full.slice(0, 7) >= startDate.slice(0, 7);
}
