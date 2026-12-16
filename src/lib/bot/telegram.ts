import os from "node:os";
import { prisma } from "@/lib/db";
import { runJob, listRegisteredJobs } from "@/lib/jobs";

// Minimal zero-dependency Telegram bot. Long-polls getUpdates and answers
// commands only from allow-listed chat ids. Runs inside the Next.js process
// (started from instrumentation.ts) so it can call runJob() directly.

interface TgMessage {
  message_id: number;
  chat: { id: number };
  text?: string;
}

interface TgUpdate {
  update_id: number;
  message?: TgMessage;
}

const startedAt = Date.now();

function api(token: string, method: string) {
  return `https://api.telegram.org/bot${token}/${method}`;
}

async function send(token: string, chatId: number, text: string) {
  try {
    await fetch(api(token, "sendMessage"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000) }),
    });
  } catch (e) {
    console.error("[bot] sendMessage failed", e);
  }
}

function fmtUptime(ms: number) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
}

async function statusText(): Promise<string> {
  const lines: string[] = [
    `host: ${os.hostname()}`,
    `uptime: ${fmtUptime(Date.now() - startedAt)}`,
    `mem: ${Math.round(process.memoryUsage().rss / 1048576)}MB rss`,
    "",
    "jobs:",
  ];
  try {
    const jobs = await prisma.job.findMany({ orderBy: { key: "asc" } });
    for (const j of jobs) {
      const when = j.lastRunAt
        ? j.lastRunAt.toISOString().slice(0, 16).replace("T", " ")
        : "never";
      lines.push(`  ${j.enabled ? "+" : "-"} ${j.key}: ${j.lastStatus ?? "?"} @ ${when}`);
    }
  } catch {
    lines.push("  (db unavailable)");
  }
  return lines.join("\n");
}

const HELP = [
  "commands:",
  "/ping — liveness check",
  "/status — host, uptime, job last-run summary",
  "/jobs — registered jobs",
  "/run <key> — run a job now",
  "/help — this list",
].join("\n");

async function handleCommand(token: string, chatId: number, text: string) {
  const [raw, ...args] = text.trim().split(/\s+/);
  const cmd = raw.toLowerCase().replace(/@\w+$/, "");

  switch (cmd) {
    case "/ping":
      await send(token, chatId, `pong — ${os.hostname()} up ${fmtUptime(Date.now() - startedAt)}`);
      return;
    case "/status":
      await send(token, chatId, await statusText());
      return;
    case "/jobs": {
      const jobs = listRegisteredJobs().map((j) => `  ${j.key} (${j.defaultSchedule})`);
      await send(token, chatId, ["registered jobs:", ...jobs].join("\n"));
      return;
    }
    case "/run": {
      const key = args[0];
      if (!key) {
        await send(token, chatId, "usage: /run <jobKey> — see /jobs");
        return;
      }
      await send(token, chatId, `running ${key}...`);
      const r = await runJob(key);
      await send(token, chatId, `${r.ok ? "ok" : "error"}: ${r.message}`.slice(0, 4000));
      return;
    }
    case "/help":
    case "/start":
      await send(token, chatId, HELP);
      return;
    default:
      await send(token, chatId, `unknown command — /help`);
  }
}

export function startTelegramBot(token: string, allowedChats: Set<number>) {
  let offset = 0;
  let stopped = false;

  async function poll() {
    while (!stopped) {
      try {
        const res = await fetch(api(token, "getUpdates"), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ offset, timeout: 30, allowed_updates: ["message"] }),
          signal: AbortSignal.timeout(45_000),
        });
        if (!res.ok) throw new Error(`getUpdates ${res.status}`);
        const data = (await res.json()) as { ok: boolean; result: TgUpdate[] };
        for (const u of data.result ?? []) {
          offset = u.update_id + 1;
          const msg = u.message;
          if (!msg?.text?.startsWith("/")) continue;
          if (!allowedChats.has(msg.chat.id)) {
            console.warn(`[bot] ignored command from unlisted chat ${msg.chat.id}`);
            continue;
          }
          handleCommand(token, msg.chat.id, msg.text).catch((e) =>
            console.error("[bot] command failed", e)
          );
        }
      } catch (e) {
        console.error("[bot] poll error — retrying in 5s", e);
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  }

  void poll();
  console.log(`[bot] telegram bot polling (allowed chats: ${[...allowedChats].join(", ")})`);

  return () => {
    stopped = true;
  };
}
