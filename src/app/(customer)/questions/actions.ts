"use server";

import { readConfig } from "../../../infra/config";
import { takeAskSlot } from "../../../business/answers/ask-rate";
import { draftAnswer } from "../../../business/answers/draft";
import { log, logRejected } from "../../../infra/log";
import { customerAlert, modelFailureMessage, questionFailure } from "../../../business/answers/notices";
import { currentUser } from "../../../business/identity/session";
import { getLanguageModel } from "../../../infra/model/get-language-model";
import { getArticleStore } from "../../../infra/store/get-article-store";
import type { AskResult } from "../../../business/answers/result.types";

export type AskResponse = AskResult | { outcome: "error"; error: string; message?: string | null };

export async function askQuestion(question: string, category = ""): Promise<AskResponse> {
  const config = readConfig();
  const failure = questionFailure(question, config.questionMaxChars);
  if (failure) {
    logRejected("ask", failure, { questionLength: question.trim().length });
    return { outcome: "error", error: failure };
  }

  const user = await currentUser();
  if (!user || user.side !== "customer") {
    logRejected("ask", "no-customer", { userId: user?.id ?? null, side: user?.side ?? null });
    return { outcome: "error", error: "empty", message: "Enter a username first." };
  }

  if (!takeAskSlot(user.id, config.askLimitPerMinute)) {
    logRejected("ask", "rate_limited", { userId: user.id });
    return { outcome: "error", error: "rate_limited", message: customerAlert("rate_limited") };
  }

  const asked = question.trim();
  const chosen = category.trim();
  try {
    return await draftAnswer({
      store: getArticleStore(),
      model: getLanguageModel(),
      modelId: config.answerDraftModel,
      retrievalLimit: config.retrievalLimit,
      question: asked,
      category: chosen,
      actorId: user.id,
    });
  } catch (error) {
    log.error({
      question: asked,
      model: config.answerDraftModel,
      message: error instanceof Error ? error.message : "failed",
    }, "answer failed");
    return { outcome: "error", error: "model", message: modelFailureMessage(error) };
  }
}
