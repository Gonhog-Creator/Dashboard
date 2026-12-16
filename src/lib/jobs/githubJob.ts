import { refreshGithubDashboard } from "@/lib/github";
import { registerJob } from "./scheduler";

registerJob({
  key: "github",
  name: "Refresh GitHub dashboard",
  defaultSchedule: "*/30 * * * *",
  handler: async () => {
    if (!process.env.GITHUB_TOKEN) return "skipped — GITHUB_TOKEN not configured";
    const data = await refreshGithubDashboard();
    const parts = [
      `${data.totalContributions} contributions`,
      `${data.activity.length} activity items`,
      `${data.myPRs.length + data.reviewRequests.length} PRs`,
    ];
    if (data.errors.length > 0) parts.push(`${data.errors.length} partial errors`);
    return parts.join(" · ");
  },
});
