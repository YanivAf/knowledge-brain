"use server";

import { redirect } from "next/navigation";
import { readConfig } from "../../../config";
import { getArticleStore } from "../../../store/runtime";

export async function saveArticle(formData: FormData) {
  const config = readConfig();
  if (config.mode !== "admin") {
    redirect("/");
  }
  const articleId = String(formData.get("articleId") ?? "");
  const baseVersionId = String(formData.get("baseVersionId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const tags = String(formData.get("tags") ?? "").split(",").map((tag) => tag.trim()).filter((tag) => tag.length > 0);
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
