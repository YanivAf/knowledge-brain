"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { readConfig } from "../../config";
import { proposeStoredChange } from "../../runtime/changes";
import { getArticleStore } from "../../store/runtime";
import { ChangeSource, ChangeType, DraftStatus } from "../../terms";
import { planOptions } from "./plans";

function publishedDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : value;
}

export async function saveChange(formData: FormData) {
  const config = readConfig();
  if (config.mode !== "admin") {
    redirect("/");
  }
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const publishedAt = publishedDate(String(formData.get("publishedAt") ?? "").trim());
  const changeType = String(formData.get("changeType") ?? "");
  const selected = new Set(formData.getAll("plans").map((plan) => String(plan)));
  const plansAffected = planOptions.filter((plan) => selected.has(plan)).join(";");
  const knownType = Object.values(ChangeType).includes(changeType as ChangeType);
  if (title.length === 0 || description.length === 0 || description.length > config.maxInputChars || !publishedAt || plansAffected.length === 0 || !knownType) {
    redirect("/changes?error=invalid");
  }
  const store = getArticleStore();
  const id = `manual-${randomUUID().slice(0, 8)}`;
  store.insertProductChange({
    id,
    source: ChangeSource.Manual,
    title,
    changeType,
    plansAffected,
    description,
    publishedAt,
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
  const shown = String(formData.get("status") ?? "");
  const store = getArticleStore();
  const change = store.listProductChanges().find((item) => item.id === id);
  if (!change || change.status !== shown || change.status !== DraftStatus.Failed) {
    redirect(`/changes/${id}?error=conflict`);
  }
  await proposeStoredChange(store, change);
  redirect("/changes");
}
