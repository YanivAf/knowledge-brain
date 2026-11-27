"use server";

import { redirect } from "next/navigation";
import { calculatedSignal, countsFromOutcomes, learningNoteLimit } from "../../proposals/learning";
import { getArticleStore } from "../../store/runtime";
import type { LearningOverride } from "../../store/article-store";
import { ChangeType, LearningSignal, ProposalAction } from "../../terms";
import { readConfig } from "../../config";
import { actorId } from "../../identity";
import { logRejected, logSaved } from "../../log";

export async function saveLearningGuidance(formData: FormData) {
  if (readConfig().mode !== "admin") {
    logRejected("save-learning", "wrong-mode");
    redirect("/");
  }
  const note = String(formData.get("note") ?? "").trim();
  if (note.length > learningNoteLimit) {
    logRejected("save-learning", "note", { noteLength: note.length, limit: learningNoteLimit });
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
  const overrides = chosen.filter((row) => {
    const count = counts.find((item) => item.changeType === row.changeType && item.action === row.action);
    return row.signal !== calculatedSignal(count);
  });
  const revision = Number(formData.get("revision"));
  if (!Number.isInteger(revision)) {
    logRejected("save-learning", "revision", { revision: String(formData.get("revision") ?? "") });
    redirect("/learning?error=conflict");
  }
  const userId = await actorId();
  const saved = store.saveLearning(overrides, note, revision, userId);
  if (!saved.ok) {
    logRejected("save-learning", "conflict", { userId, revision });
    redirect("/learning?error=conflict");
  }
  logSaved("save-learning", { userId, revision, overrides: overrides.length });
  redirect("/learning?saved=1");
}
