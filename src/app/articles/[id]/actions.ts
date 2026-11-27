"use server";

import { redirect } from "next/navigation";
import { readConfig } from "../../../config";
import { actorId } from "../../../identity";
import { logRejected, logSaved } from "../../../log";
import { archivedArticleBody } from "../../../proposals/archive";
import { getArticleStore } from "../../../store/runtime";
import { earlierArticleBody } from "../earlier-body";
import { tagsFromForm } from "../tags";

export async function saveArticle(formData: FormData) {
  const config = readConfig();
  if (config.mode !== "admin") {
    logRejected("save-article", "wrong-mode", { mode: config.mode });
    redirect("/");
  }
  const articleId = String(formData.get("articleId") ?? "");
  const baseVersionId = String(formData.get("baseVersionId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const tags = tagsFromForm(formData);
  const body = String(formData.get("body") ?? "");
  if (title.length === 0 || category.length === 0 || body.trim().length === 0) {
    logRejected("save-article", "invalid", {
      articleId,
      titleLength: title.length,
      categoryLength: category.length,
      bodyLength: body.trim().length,
    });
    redirect(`/articles/${articleId}?error=invalid`);
  }
  const userId = await actorId();
  const result = getArticleStore().saveManualEdit({ articleId, baseVersionId, title, category, tags, body, userId });
  if (!result.ok) {
    logRejected("save-article", result.reason, { articleId, userId, baseVersionId });
    redirect(`/articles/${articleId}?error=${result.reason}`);
  }
  logSaved("save-article", { articleId, userId, versionId: result.versionId });
  redirect(`/articles/${articleId}`);
}

export async function archiveArticle(formData: FormData) {
  if (readConfig().mode !== "admin") {
    logRejected("archive-article", "wrong-mode");
    redirect("/");
  }
  const articleId = String(formData.get("articleId") ?? "");
  const baseVersionId = String(formData.get("baseVersionId") ?? "");
  const store = getArticleStore();
  const article = store.getArticle(articleId);
  if (!article || article.versionId !== baseVersionId) {
    logRejected("archive-article", "conflict", { articleId, baseVersionId, versionId: article?.versionId ?? null });
    redirect(`/articles/${articleId}?error=conflict`);
  }
  if (article.body === archivedArticleBody) {
    logRejected("archive-article", "already-archived", { articleId });
    redirect(`/articles/${articleId}`);
  }
  const userId = await actorId();
  const result = store.saveManualEdit({
    articleId,
    baseVersionId,
    title: article.title,
    category: article.category,
    tags: article.tags,
    body: archivedArticleBody,
    userId,
  });
  if (!result.ok) {
    logRejected("archive-article", result.reason, { articleId, userId, baseVersionId });
  } else {
    logSaved("archive-article", { articleId, userId, versionId: result.versionId });
  }
  redirect(result.ok ? `/articles/${articleId}` : `/articles/${articleId}?error=${result.reason}`);
}

export async function restoreArticle(formData: FormData) {
  if (readConfig().mode !== "admin") {
    logRejected("restore-article", "wrong-mode");
    redirect("/");
  }
  const articleId = String(formData.get("articleId") ?? "");
  const baseVersionId = String(formData.get("baseVersionId") ?? "");
  const store = getArticleStore();
  const article = store.getArticle(articleId);
  if (!article || article.versionId !== baseVersionId) {
    logRejected("restore-article", "conflict", { articleId, baseVersionId, versionId: article?.versionId ?? null });
    redirect(`/articles/${articleId}?error=conflict`);
  }
  const body = earlierArticleBody(store.listVersions(articleId), article.versionId, (id) => store.versionBody(id));
  if (!body) {
    logRejected("restore-article", "no-earlier-body", { articleId });
    redirect(`/articles/${articleId}`);
  }
  const userId = await actorId();
  const result = store.saveManualEdit({
    articleId,
    baseVersionId,
    title: article.title,
    category: article.category,
    tags: article.tags,
    body,
    userId,
  });
  if (!result.ok) {
    logRejected("restore-article", result.reason, { articleId, userId, baseVersionId });
  } else {
    logSaved("restore-article", { articleId, userId, versionId: result.versionId });
  }
  redirect(result.ok ? `/articles/${articleId}` : `/articles/${articleId}?error=${result.reason}`);
}
