import { NextResponse } from "next/server";
import { readConfig } from "../../config";
import { compileAnswerGraph } from "../../graphs/answer-graph";
import { log } from "../../log";
import { questionFailure } from "../../notices";
import { getLanguageModel } from "../../runtime/model";
import { getArticleStore } from "../../store/runtime";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const config = readConfig();
  const type = request.headers.get("content-type") ?? "";
  let question = "";
  if (type.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as { question?: unknown } | null;
    question = typeof body?.question === "string" ? body.question : "";
  } else {
    const form = await request.formData();
    question = String(form.get("question") ?? "");
  }

  const failure = questionFailure(question, config.questionMaxChars);
  if (failure) {
    return NextResponse.json({ outcome: "error", error: failure }, { status: 400 });
  }

  try {
    const graph = compileAnswerGraph({
      store: getArticleStore(),
      model: getLanguageModel(),
      modelId: config.answerDraftModel,
      retrievalLimit: config.retrievalLimit,
    });
    const result = await graph.invoke({ question: question.trim(), sections: [], result: null });
    return NextResponse.json(result.result ?? { outcome: "gap" });
  } catch (error) {
    log.error({
      question: question.trim(),
      model: config.answerDraftModel,
      message: error instanceof Error ? error.message : "failed",
    }, "answer failed");
    return NextResponse.json(
      { outcome: "error", error: "model", message: "The model call failed. Please try again." },
      { status: 502 },
    );
  }
}
