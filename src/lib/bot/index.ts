import { startTelegramBot } from "./telegram";

// Started from instrumentation.ts alongside the job scheduler. No-op unless
// TELEGRAM_BOT_TOKEN is set. TELEGRAM_CHAT_IDS is a comma-separated allow-list
// of chat ids permitted to issue commands — everything else is ignored.

let started = false;

export function startBot() {
  if (started) return;
  started = true;

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.log("[bot] TELEGRAM_BOT_TOKEN not set — bot disabled");
    return;
  }

  const allowed = new Set(
    (process.env.TELEGRAM_CHAT_IDS ?? "")
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n))
  );
  if (allowed.size === 0) {
    console.error("[bot] TELEGRAM_CHAT_IDS empty — bot would answer anyone; refusing to start");
    return;
  }

  startTelegramBot(token, allowed);
}
