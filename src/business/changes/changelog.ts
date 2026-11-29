import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv } from "./csv";
import { logger, logRejected } from "../../infra/log";
import { readConfig } from "../../infra/config";
import { draftProposals } from "../proposals/draft";
import type { ArticleStore, ProductChange } from "../../infra/store/article-store.types";
import { ChangeSource, DraftStatus } from "../terms";
import { getLanguageModel } from "../../infra/model/get-language-model";

const file = "src/business/changes/changelog.ts";
const log = logger(file);

function loadFeedChanges(store: ArticleStore, csvText: string): number {
  let inserted = 0;
  for (const row of parseCsv(csvText)) {
    if (!row.change_id || !row.title || !row.description) {
      continue;
    }
    const added = store.insertProductChange({
      id: row.change_id,
      source: ChangeSource.Feed,
      title: row.title,
      changeType: row.change_type || "update",
      plansAffected: row.plans_affected || "",
      description: row.description,
      publishedAt: row.published_at || null,
    });
    if (added) {
      inserted += 1;
    }
  }
  return inserted;
}

export async function proposeStoredChange(store: ArticleStore, change: ProductChange): Promise<void> {
  const config = readConfig();
  const claimed = store.claimProductChange(change.id);
  if (!claimed) {
    logRejected(file, "propose-change", "already-claimed", { changeId: change.id, status: change.status });
    return;
  }
  log.info({ action: "propose-change", changeId: change.id, model: config.proposalDraftModel }, "proposing");
  try {
    const saved = await draftProposals({
      store,
      model: getLanguageModel(),
      modelId: config.proposalDraftModel,
      retrievalLimit: config.retrievalLimit,
      change,
    });
    if (saved < 1) {
      store.markProductChange(change.id, DraftStatus.NoProposal);
      log.info({ changeId: change.id }, "no proposal was saved");
      return;
    }
    store.markProductChange(change.id, DraftStatus.Proposed);
    log.info({ changeId: change.id, saved }, "proposals saved");
  } catch (error) {
    store.markProductChange(change.id, DraftStatus.Failed);
    log.error({ changeId: change.id, message: error instanceof Error ? error.message : "failed" }, "proposal failed");
  }
}

function readFeed(): string {
  return readFileSync(join(process.cwd(), "data/taskflow-product-changes.csv"), "utf8");
}

export async function pollChangelog(store: ArticleStore): Promise<void> {
  const inserted = loadFeedChanges(store, readFeed());
  if (inserted > 0) {
    log.info({ inserted }, "product changes stored");
  }
  const waiting = store.listProductChanges().filter((change) => change.status === DraftStatus.Received || change.status === DraftStatus.Failed);
  for (const change of waiting) {
    await proposeStoredChange(store, change);
  }
}
