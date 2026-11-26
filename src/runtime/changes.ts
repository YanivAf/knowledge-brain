import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv } from "../csv";
import { log } from "../log";
import { readConfig } from "../config";
import { compileProposalGraph } from "../graphs/proposal-graph";
import type { ArticleStore, ProductChange } from "../store/article-store";
import { ChangeSource, DraftStatus } from "../terms";
import { getLanguageModel } from "./model";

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
    return;
  }
  try {
    const graph = compileProposalGraph({
      store,
      model: getLanguageModel(),
      modelId: config.proposalDraftModel,
      retrievalLimit: config.retrievalLimit,
    });
    const result = await graph.invoke({ change, sections: [], saved: 0 });
    if (result.saved < 1) {
      store.markProductChange(change.id, DraftStatus.NoProposal);
      log.info({ changeId: change.id }, "no proposal was saved");
      return;
    }
    store.markProductChange(change.id, DraftStatus.Proposed);
    log.info({ changeId: change.id, saved: result.saved }, "proposals saved");
  } catch (error) {
    store.markProductChange(change.id, DraftStatus.Failed);
    log.error({ changeId: change.id, message: error instanceof Error ? error.message : "failed" }, "proposal failed");
  }
}

async function readFeed(): Promise<string> {
  const port = process.env.PORT ?? "3001";
  try {
    const response = await fetch(`http://127.0.0.1:${port}/feed/changes`);
    if (response.ok) {
      return await response.text();
    }
  } catch {
    // The server may still be starting. The file is the same feed.
  }
  return readFileSync(join(process.cwd(), "data/taskflow-product-changes.csv"), "utf8");
}

export async function pollChangelog(store: ArticleStore): Promise<void> {
  const inserted = loadFeedChanges(store, await readFeed());
  if (inserted > 0) {
    log.info({ inserted }, "product changes stored");
  }
  const waiting = store.listProductChanges().filter((change) => change.status === DraftStatus.Received || change.status === DraftStatus.Failed);
  for (const change of waiting) {
    await proposeStoredChange(store, change);
  }
}
