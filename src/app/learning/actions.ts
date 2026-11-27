"use server";

import { redirect } from "next/navigation";
import { calculatedSignal, countsFromOutcomes, learningNoteLimit, signalsConflict } from "../../proposals/learning";
import { getArticleStore } from "../../store/runtime";
import type { LearningOverride } from "../../store/article-store";
import { ChangeType, LearningSignal, ProposalAction } from "../../terms";
import { readConfig } from "../../config";

export async function saveLearningGuidance(formData: FormData) {
  if (readConfig().mode !== "admin") {
    redirect("/");
  }
  const note = String(formData.get("note") ?? "").trim();
  if (note.length > learningNoteLimit) {
    redirect("/learning?error=note");
  }
  const store = getArticleStore();
  const counts = countsFromOutcomes(store.learningOutcomes());
  const chosen: LearningOverride[] = [];
  for (const changeType of Object.values(ChangeType)) {
    for (const action of Object.values(ProposalAction)) {
      const signal = String(formData.get(`${changeType}:${action}`) ?? "");
      if (!Object.values(LearningSignal).includes(signal as LearningSignal)) {
        continue;
      }
      chosen.push({ changeType, action, signal: signal as LearningSignal });
    }
  }
  if (signalsConflict(chosen)) {
    redirect("/learning?error=conflict");
  }
  const overrides = chosen.filter((row) => {
    const count = counts.find((item) => item.changeType === row.changeType && item.action === row.action);
    return row.signal !== calculatedSignal(count, counts);
  });
  store.saveLearning(overrides, note);
  redirect("/learning?saved=1");
}
