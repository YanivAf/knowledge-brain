"use server";

import { redirect } from "next/navigation";
import { readConfig } from "../../../config";
import { archivedArticleBody } from "../../../proposals/archive";
import { getArticleStore } from "../../../store/runtime";
import { earlierArticleBody } from "../earlier-body";
import { tagsFromForm } from "../tags";

export async function saveArticle(formData: FormData) {
  const config = readConfig();
  if (config.mode !== "admin") {
    redirect("/");
  }
  const articleId = String(formData.get("articleId") ?? "");
  const baseVersionId = String(formData.get("baseVersionId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const tags = tagsFromForm(formData);
  const body = String(formData.get("body") ?? "");
  if (title.length === 0 || category.length === 0 || body.trim().length === 0) {
    redirect(`/articles/${articleId}?error=invalid`);
  }
  const result = getArticleStore().saveManualEdit({ articleId, baseVersionId, title, category, tags, body });
  if (!result.ok) {
    redirect(`/articles/${articleId}?error=${result.reason}`);
  }
  redirect(`/articles/${articleId}`);
}

export async function archiveArticle(formData: FormData) {
  if (readConfig().mode !== "admin") {
    redirect("/");
  }
  const articleId = String(formData.get("articleId") ?? "");
  const baseVersionId = String(formData.get("baseVersionId") ?? "");
  const store = getArticleStore();
  const article = store.getArticle(articleId);
  if (!article || article.versionId !== baseVersionId) {
    redirect(`/articles/${articleId}?error=conflict`);
  }
  if (article.body === archivedArticleBody) {
    redirect(`/articles/${articleId}`);
  }
  const result = store.saveManualEdit({
    articleId,
    baseVersionId,
    title: article.title,
    category: article.category,
    tags: article.tags,
    body: archivedArticleBody,
  });
  redirect(result.ok ? `/articles/${articleId}` : `/articles/${articleId}?error=${result.reason}`);
}

export async function restoreArticle(formData: FormData) {
  if (readConfig().mode !== "admin") {
    redirect("/");
  }
  const articleId = String(formData.get("articleId") ?? "");
  const baseVersionId = String(formData.get("baseVersionId") ?? "");
  const store = getArticleStore();
  const article = store.getArticle(articleId);
  if (!article || article.versionId !== baseVersionId) {
    redirect(`/articles/${articleId}?error=conflict`);
  }
  const body = earlierArticleBody(store.listVersions(articleId), article.versionId, (id) => store.versionBody(id));
  if (!body) {
    redirect(`/articles/${articleId}`);
  }
  const result = store.saveManualEdit({
    articleId,
    baseVersionId,
    title: article.title,
    category: article.category,
    tags: article.tags,
    body,
  });
  redirect(result.ok ? `/articles/${articleId}` : `/articles/${articleId}?error=${result.reason}`);
}
