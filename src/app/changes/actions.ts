"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { readConfig } from "../../config";
import { actorId, currentUser } from "../../identity";
import { logRejected, logSaved } from "../../log";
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
    logRejected("save-change", "wrong-mode", { mode: config.mode });
    redirect("/");
  }
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const publishedRaw = String(formData.get("publishedAt") ?? "").trim();
  const publishedAt = publishedDate(publishedRaw);
  const changeType = String(formData.get("changeType") ?? "");
  const selected = new Set(formData.getAll("plans").map((plan) => String(plan)));
  const plansAffected = planOptions.filter((plan) => selected.has(plan)).join(";");
  const knownType = Object.values(ChangeType).includes(changeType as ChangeType);
  const missing: string[] = [];
  if (title.length === 0) {
    missing.push("a title");
  }
  if (description.length === 0) {
    missing.push("a description");
  } else if (description.length > config.maxInputChars) {
    missing.push(`a description of at most ${config.maxInputChars} characters`);
  }
  if (!publishedAt) {
    missing.push("a published date");
  }
  if (!knownType) {
    missing.push("a change type");
  }
  if (plansAffected.length === 0) {
    missing.push("at least one plan");
  }
  if (missing.length > 0) {
    const user = await currentUser();
    logRejected("save-change", "invalid", {
      userId: user?.id ?? null,
      missing,
      titleLength: title.length,
      descriptionLength: description.length,
      publishedAt: publishedRaw,
      changeType,
      plans: [...selected],
    });
    redirect(`/changes?error=invalid&need=${encodeURIComponent(missing.join(", "))}`);
  }
  const userId = await actorId();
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
    userId,
  });
  logSaved("save-change", { id, userId, changeType, plans: plansAffected });
  const change = store.listProductChanges().find((item) => item.id === id);
  if (change) {
    void proposeStoredChange(store, change);
  }
  redirect("/changes?saved=1");
}

export async function retryChange(formData: FormData) {
  const config = readConfig();
  if (config.mode !== "admin") {
    logRejected("retry-change", "wrong-mode", { mode: config.mode });
    redirect("/");
  }
  const id = String(formData.get("id") ?? "");
  const shown = String(formData.get("status") ?? "");
  const store = getArticleStore();
  const change = store.listProductChanges().find((item) => item.id === id);
  if (!change || change.status !== shown || change.status !== DraftStatus.Failed) {
    logRejected("retry-change", "conflict", { id, shown, status: change?.status ?? null });
    redirect(`/changes/${id}?error=conflict`);
  }
  const userId = await actorId();
  logSaved("retry-change", { id, userId });
  store.noteRetry(id, userId);
  await proposeStoredChange(store, change);
  redirect("/changes");
}
