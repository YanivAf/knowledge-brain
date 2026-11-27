"use server";

import { redirect } from "next/navigation";
import { readConfig } from "../../../config";
import { getArticleStore } from "../../../store/runtime";
import { tagsFromForm } from "../tags";

export async function createArticle(formData: FormData) {
  if (readConfig().mode !== "admin") {
    redirect("/");
  }
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const body = String(formData.get("body") ?? "");
  if (title.length === 0 || category.length === 0 || body.trim().length === 0) {
    redirect("/articles/new?error=invalid");
  }
  const articleId = getArticleStore().createArticle({ title, category, tags: tagsFromForm(formData), body });
  redirect(`/articles/${articleId}`);
}
