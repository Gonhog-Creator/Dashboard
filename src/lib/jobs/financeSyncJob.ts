import { syncAllItems } from "@/lib/finance/plaid";
import { registerJob, DegradedError } from "./scheduler";

registerJob({
  key: "finance-sync",
  name: "Sync Plaid transactions + balances",
  defaultSchedule: "17 */4 * * *", // every 4h, off the hour
  handler: async () => {
    const result = await syncAllItems();
    // syncAllItems embeds per-item failures in its summary string; any item
    // error means the sync is partially broken even though the job ran.
    if (/: error\b/i.test(result)) throw new DegradedError(result);
    return result;
  },
});
