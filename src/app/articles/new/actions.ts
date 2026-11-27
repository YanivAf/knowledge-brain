"use server";

import { redirect } from "next/navigation";
import { readConfig } from "../../../config";
import { actorId } from "../../../identity";
import { logRejected, logSaved } from "../../../log";
import { getArticleStore } from "../../../store/runtime";
import { tagsFromForm } from "../tags";

export async function createArticle(formData: FormData) {
  if (readConfig().mode !== "admin") {
    logRejected("create-article", "wrong-mode");
    redirect("/");
  }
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
