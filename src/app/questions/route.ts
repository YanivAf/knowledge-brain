import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "The answer graph is not available in this build yet." },
    { status: 501 },
  );
}
