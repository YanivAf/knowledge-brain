import { NextResponse, type NextRequest } from "next/server";
import { pathAllowed, type Mode } from "./access";

export function middleware(request: NextRequest) {
  const mode = process.env.KNOWLEDGE_BRAIN_MODE;
  if (mode !== "customer" && mode !== "admin") {
    return new NextResponse("KNOWLEDGE_BRAIN_MODE must be customer or admin.", { status: 500 });
  }
  if (!pathAllowed(mode as Mode, request.nextUrl.pathname)) {
    return new NextResponse(null, { status: 404 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
