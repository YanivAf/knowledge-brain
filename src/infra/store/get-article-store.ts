import { join } from "node:path";
import { readConfig } from "../config";
import { log } from "../log";
import { createArticleStore, loadProvidedArticles, type AppStore } from "./sqlite-article-store";

let store: AppStore | undefined;

export function getArticleStore(): AppStore {
  if (store) {
    store.applySchema();
    return store;
  }
  const config = readConfig();
  store = createArticleStore(config.databasePath);
  store.applySchema();
  const articlesPath = join(process.cwd(), "data/taskflow-kb-articles.json");
  store.seedIfEmpty(loadProvidedArticles(articlesPath));
  log.info({ mode: config.mode, databasePath: config.databasePath }, "article store ready");
  return store;
}
