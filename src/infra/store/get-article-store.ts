import { join } from "node:path";
import { readConfig } from "../config";
import { logger } from "../log";
import { createArticleStore, loadProvidedArticles, type AppStore } from "./sqlite-article-store";

const log = logger("src/infra/store/get-article-store.ts");

let store: AppStore | undefined;

export function getArticleStore(): AppStore {
  if (store) {
    return store;
  }
  const config = readConfig();
  store = createArticleStore(config.databasePath);
  const articlesPath = join(process.cwd(), "data/taskflow-kb-articles.json");
  store.seedIfEmpty(loadProvidedArticles(articlesPath));
  log.info({ mode: config.mode, databasePath: config.databasePath }, "article store ready");
  return store;
}
