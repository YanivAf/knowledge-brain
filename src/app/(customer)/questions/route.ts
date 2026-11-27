import { NextResponse } from "next/server";
import { readConfig } from "../../../infra/config";
import { draftAnswer } from "../../../business/answers/draft";
import { log, logRejected } from "../../../infra/log";
import { modelFailureMessage, questionFailure } from "../../../business/answers/notices";
import { currentUser } from "../../../business/identity/session";
import { getLanguageModel } from "../../../infra/model/get-language-model";
import { getArticleStore } from "../../../infra/store/get-article-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const config = readConfig();
  const type = request.headers.get("content-type") ?? "";
  let question = "";
  let category = "";
  if (type.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as { question?: unknown; category?: unknown } | null;
    question = typeof body?.question === "string" ? body.question : "";
    category = typeof body?.category === "string" ? body.category.trim() : "";
  } else {
    const form = await request.formData();
    question = String(form.get("question") ?? "");
    category = String(form.get("category") ?? "").trim();
  }

  const failure = questionFailure(question, config.questionMaxChars);
  if (failure) {
    logRejected("ask", failure, { questionLength: question.trim().length });
    return NextResponse.json({ outcome: "error", error: failure }, { status: 400 });
  }

  const user = await currentUser();
  if (!user || user.side !== "customer") {
    logRejected("ask", "no-customer", { userId: user?.id ?? null, side: user?.side ?? null });
    return NextResponse.json({ outcome: "error", error: "empty", message: "Enter a username first." }, { status: 401 });
  }

  try {
    const result = await draftAnswer({
      store: getArticleStore(),
      model: getLanguageModel(),
      modelId: config.answerDraftModel,
      retrievalLimit: config.retrievalLimit,
      question: question.trim(),
      category,
      actorId: user.id,
    });
    return NextResponse.json(result);
  } catch (error) {
    log.error({
      question: question.trim(),
      model: config.answerDraftModel,
      message: error instanceof Error ? error.message : "failed",
    }, "answer failed");
    return NextResponse.json(
      { outcome: "error", error: "model", message: modelFailureMessage(error) },
      { status: 502 },
    );
  }
}
