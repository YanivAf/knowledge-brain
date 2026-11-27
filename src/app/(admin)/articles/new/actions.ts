"use server";

import { redirect } from "next/navigation";
import { actorId } from "../../../../business/identity/session";
import { logRejected, logSaved } from "../../../../infra/log";
import { getArticleStore } from "../../../../infra/store/get-article-store";
import { tagsFromForm } from "../../../../business/articles/tags";

export async function createArticle(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const body = String(formData.get("body") ?? "");
  if (title.length === 0 || category.length === 0 || body.trim().length === 0) {
    logRejected("create-article", "invalid", {
      titleLength: title.length,
      categoryLength: category.length,
      bodyLength: body.trim().length,
    });
    redirect("/articles/new?error=invalid");
  }
  const userId = await actorId();
  const articleId = getArticleStore().createArticle({ title, category, tags: tagsFromForm(formData), body, userId });
  logSaved("create-article", { articleId, userId });
  redirect(`/articles/${articleId}`);
}
