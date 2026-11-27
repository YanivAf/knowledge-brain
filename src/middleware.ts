import { NextResponse, type NextRequest } from "next/server";
import { pathAllowed, type Mode } from "./infra/access";

export function middleware(request: NextRequest) {
  const mode = process.env.KNOWLEDGE_BRAIN_MODE;
  if (mode !== "customer" && mode !== "admin") {
    return new NextResponse("KNOWLEDGE_BRAIN_MODE must be customer or admin.", { status: 500 });
  }
  if (!pathAllowed(mode as Mode, request.nextUrl.pathname)) {
    const home = request.nextUrl.clone();
    home.pathname = "/";
    home.search = "?unavailable=1";
    return NextResponse.redirect(home);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
