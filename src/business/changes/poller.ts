import { readConfig } from "../../infra/config";
import { log } from "../../infra/log";
import { pollChangelog } from "./changelog";
import { getArticleStore } from "../../infra/store/get-article-store";

const pollerGlobal = globalThis as typeof globalThis & { __knowledgeBrainPoller?: true };

export function startChangelogPoller(): void {
  if (pollerGlobal.__knowledgeBrainPoller || process.env.KNOWLEDGE_BRAIN_MODE !== "admin") {
    return;
  }
  pollerGlobal.__knowledgeBrainPoller = true;
  const config = readConfig();
  getArticleStore().failProposingChanges();
  let running = false;
  const tick = () => {
    if (running) {
      log.warn({ action: "poll-changelog", reason: "still-running" }, "rejected");
      return;
    }
    running = true;
    pollChangelog(getArticleStore()).catch((error: unknown) => {
      log.error({ message: error instanceof Error ? error.message : "poll failed" }, "changelog poll failed");
    }).finally(() => {
      running = false;
    });
  };
  tick();
  setInterval(tick, config.pollIntervalMs).unref?.();
}
