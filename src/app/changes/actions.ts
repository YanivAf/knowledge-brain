"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { readConfig } from "../../config";
import { proposeStoredChange } from "../../runtime/changes";
import { getArticleStore } from "../../store/runtime";
import { ChangeSource } from "../../terms";

export async function saveChange(formData: FormData) {
  const config = readConfig();
  if (config.mode !== "admin") {
    redirect("/");
  }
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (title.length === 0 || description.length === 0 || description.length > config.maxInputChars) {
    redirect("/changes?error=invalid");
  }
  const store = getArticleStore();
  const id = `manual-${randomUUID().slice(0, 8)}`;
  store.insertProductChange({
    id,
    source: ChangeSource.Manual,
    title,
    changeType: "update",
    plansAffected: "",
    description,
    publishedAt: null,
  });
  const change = store.listProductChanges().find((item) => item.id === id);
  if (change) {
    void proposeStoredChange(store, change);
  }
  redirect("/changes?saved=1");
}

export async function retryChange(formData: FormData) {
  const config = readConfig();
  if (config.mode !== "admin") {
    redirect("/");
  }
  const id = String(formData.get("id") ?? "");
  const store = getArticleStore();
  const change = store.listProductChanges().find((item) => item.id === id);
  if (change?.status === "failed") {
    await proposeStoredChange(store, change);
  }
  redirect("/changes");
}
