"use server";

import { redirect } from "next/navigation";
import { readConfig } from "../../config";
import { actorId } from "../../identity";
import { logRejected, logSaved } from "../../log";
import { getArticleStore } from "../../store/runtime";
import { GapStatus } from "../../terms";

export async function setGapStatus(formData: FormData) {
  if (readConfig().mode !== "admin") {
    logRejected("gap-status", "wrong-mode");
    redirect("/");
  }
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const shown = String(formData.get("shown") ?? "");
  const back = formData.get("hideResolved") === "1" ? "/gaps?hideResolved=1" : "/gaps";
  const known = (value: string): value is GapStatus => value === GapStatus.Open || value === GapStatus.Acknowledged || value === GapStatus.Resolved;
  if (!known(status) || !known(shown)) {
    logRejected("gap-status", "invalid", { id, shown, status });
    redirect(`${back}${back.includes("?") ? "&" : "?"}error=conflict`);
  }
  const userId = await actorId();
  const saved = getArticleStore().setGapStatus(id, shown, status, userId);
  if (!saved.ok) {
    logRejected("gap-status", "conflict", { id, userId, shown, status });
    redirect(`${back}${back.includes("?") ? "&" : "?"}error=conflict`);
  }
  logSaved("gap-status", { id, userId, from: shown, to: status });
  redirect(back);
}
