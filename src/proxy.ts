import { type NextRequest, NextResponse } from "next/server";

import { SESSION_COOKIE, isValidSessionToken, readAuthConfig } from "@/lib/session";

export function proxy(request: NextRequest) {
  const config = readAuthConfig();
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const authenticated = "secret" in config && isValidSessionToken(token, config.secret);
  const { pathname } = request.nextUrl;

  if (pathname === "/login") {
    return authenticated ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }
  if (authenticated) return NextResponse.next();

  const loginUrl = new URL("/login", request.url);
  if (pathname !== "/") loginUrl.searchParams.set("voltar", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|robots.txt).*)"],
};
