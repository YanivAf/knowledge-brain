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
  const body = String(formData.get("body") ?? "");
  if (body.length === 0 || body.length > config.maxInputChars) {
    redirect(`/articles/${articleId}?error=invalid`);
  }
  const result = getArticleStore().saveManualEdit({ articleId, baseVersionId, body });
  if (!result.ok) {
    redirect(`/articles/${articleId}?error=${result.reason}`);
  }
  redirect(`/articles/${articleId}`);
}
