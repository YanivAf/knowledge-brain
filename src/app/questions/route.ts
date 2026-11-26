import { NextResponse } from "next/server";
import { readConfig } from "../../config";
import { questionFailure } from "../../notices";

const statusFor = {
  empty: 400,
  too_long: 400,
  not_ready: 501,
} as const;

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

  const failure = questionFailure(question, config.maxInputChars);
  const accept = request.headers.get("accept") ?? "";
  if (accept.includes("text/html")) {
    return NextResponse.redirect(new URL(`/?error=${failure}`, request.url), 303);
  }
  return NextResponse.json({ error: failure }, { status: statusFor[failure] });
}
