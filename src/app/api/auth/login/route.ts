import { NextResponse } from "next/server";
import {
  AuthenticatedSession,
  authenticateCredentialsDetailed,
  createSessionToken,
  isAuthConfigured,
  sessionCookieName,
  sessionDurationSeconds,
} from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isAuthConfigured()) {
    return NextResponse.redirect(new URL("/?error=config", request.url), { status: 303 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return new NextResponse("Invalid login request.", { status: 400 });
  }

  const username = formData.get("username");
  const password = formData.get("password");
  const loginMode = formData.get("loginMode");
  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username.length > 64 ||
    password.length > 256
  ) {
    return NextResponse.redirect(new URL("/?error=invalid", request.url), { status: 303 });
  }

  const authResult = await authenticateCredentialsDetailed(username, password);
  if (!authResult.ok) {
    return NextResponse.redirect(new URL(`/?error=${authResult.reason}`, request.url), {
      status: 303,
    });
  }

  const session: AuthenticatedSession = authResult.session;

  if (session.role === "student" && loginMode === "kids") {
    session.portalMode = "kids";
  }

  const response = NextResponse.redirect(new URL("/", request.url), { status: 303 });
  response.cookies.set(sessionCookieName, createSessionToken(session), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: sessionDurationSeconds,
  });
  return response;
}
