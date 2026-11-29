"use server";

import { redirect } from "next/navigation";
import { actorId } from "../../../../business/identity/session";
import { logRejected, logSaved } from "../../../../infra/log";

const file = "src/app/(admin)/articles/[id]/actions.ts";
import { archivedArticleBody } from "../../../../business/proposals/archive.constants";
import { getArticleStore } from "../../../../infra/store/get-article-store";
import { earlierArticleBody } from "../earlier-body";
import { tagsFromForm } from "../../../../business/articles/tags";

export async function saveArticle(formData: FormData) {
  const articleId = String(formData.get("articleId") ?? "");
  const baseVersionId = String(formData.get("baseVersionId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const tags = tagsFromForm(formData);
  const body = String(formData.get("body") ?? "");
  if (title.length === 0 || category.length === 0 || body.trim().length === 0) {
    logRejected(file, "save-article", "invalid", {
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
    logRejected(file, "save-article", result.reason, { articleId, userId, baseVersionId });
    redirect(`/articles/${articleId}?error=${result.reason}`);
  }
  logSaved(file, "save-article", { articleId, userId, versionId: result.versionId });
  redirect(`/articles/${articleId}`);
}

export async function archiveArticle(formData: FormData) {
  const articleId = String(formData.get("articleId") ?? "");
  const baseVersionId = String(formData.get("baseVersionId") ?? "");
  const store = getArticleStore();
  const article = store.getArticle(articleId);
  if (!article || article.versionId !== baseVersionId) {
    logRejected(file, "archive-article", "conflict", { articleId, baseVersionId, versionId: article?.versionId ?? null });
    redirect(`/articles/${articleId}?error=conflict`);
  }
  if (article.body === archivedArticleBody) {
    logRejected(file, "archive-article", "already-archived", { articleId });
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
    logRejected(file, "archive-article", result.reason, { articleId, userId, baseVersionId });
  } else {
    logSaved(file, "archive-article", { articleId, userId, versionId: result.versionId });
  }
  redirect(result.ok ? `/articles/${articleId}` : `/articles/${articleId}?error=${result.reason}`);
}

export async function restoreArticle(formData: FormData) {
  const articleId = String(formData.get("articleId") ?? "");
  const baseVersionId = String(formData.get("baseVersionId") ?? "");
  const store = getArticleStore();
  const article = store.getArticle(articleId);
  if (!article || article.versionId !== baseVersionId) {
    logRejected(file, "restore-article", "conflict", { articleId, baseVersionId, versionId: article?.versionId ?? null });
    redirect(`/articles/${articleId}?error=conflict`);
  }
  const body = earlierArticleBody(store.listVersions(articleId), article.versionId, (id) => store.versionBody(id));
  if (!body) {
    logRejected(file, "restore-article", "no-earlier-body", { articleId });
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
    logRejected(file, "restore-article", result.reason, { articleId, userId, baseVersionId });
  } else {
    logSaved(file, "restore-article", { articleId, userId, versionId: result.versionId });
  }
  redirect(result.ok ? `/articles/${articleId}` : `/articles/${articleId}?error=${result.reason}`);
}
