"use server";

import { redirect } from "next/navigation";
import { actorId } from "../../../business/identity/session";
import { logRejected, logSaved } from "../../../infra/log";

const file = "src/app/(admin)/gaps/actions.ts";
import { getArticleStore } from "../../../infra/store/get-article-store";
import { GapStatus } from "../../../business/terms";
import { gapsReturnHref, hidesResolved } from "./list-query";

export async function setGapStatus(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const shown = String(formData.get("shown") ?? "");
  const back = gapsReturnHref(hidesResolved(String(formData.get("hideResolved") ?? "")));
  const known = (value: string): value is GapStatus => value === GapStatus.Open || value === GapStatus.Acknowledged || value === GapStatus.Resolved;
  if (!known(status) || !known(shown)) {
    logRejected(file, "gap-status", "invalid", { id, shown, status });
    redirect(`${back}${back.includes("?") ? "&" : "?"}error=conflict`);
  }
  const userId = await actorId();
  const saved = getArticleStore().setGapStatus(id, shown, status, userId);
  if (!saved.ok) {
    logRejected(file, "gap-status", "conflict", { id, userId, shown, status });
    redirect(`${back}${back.includes("?") ? "&" : "?"}error=conflict`);
  }
  logSaved(file, "gap-status", { id, userId, from: shown, to: status });
  redirect(back);
}
