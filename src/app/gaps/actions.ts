"use server";

import { redirect } from "next/navigation";
import { readConfig } from "../../config";
import { getArticleStore } from "../../store/runtime";
import { GapStatus } from "../../terms";

export async function setGapStatus(formData: FormData) {
  if (readConfig().mode !== "admin") {
    redirect("/");
  }
  const status = String(formData.get("status") ?? "");
  const shown = String(formData.get("shown") ?? "");
  const back = formData.get("hideResolved") === "1" ? "/gaps?hideResolved=1" : "/gaps";
  const known = (value: string): value is GapStatus => value === GapStatus.Open || value === GapStatus.Acknowledged || value === GapStatus.Resolved;
  if (!known(status) || !known(shown)) {
    redirect(`${back}${back.includes("?") ? "&" : "?"}error=conflict`);
  }
  const saved = getArticleStore().setGapStatus(String(formData.get("id") ?? ""), shown, status);
  if (!saved.ok) {
    redirect(`${back}${back.includes("?") ? "&" : "?"}error=conflict`);
  }
  redirect(back);
}
