"use server";

import { redirect } from "next/navigation";
import { readConfig } from "../../config";
import { getArticleStore } from "../../store/runtime";

export async function acknowledgeGap(formData: FormData) {
  if (readConfig().mode !== "admin") {
    redirect("/");
  }
  getArticleStore().acknowledgeGap(String(formData.get("id") ?? ""));
  redirect("/gaps");
}

export async function resolveGap(formData: FormData) {
  if (readConfig().mode !== "admin") {
    redirect("/");
  }
  getArticleStore().resolveGap(String(formData.get("id") ?? ""));
  redirect("/gaps");
}
