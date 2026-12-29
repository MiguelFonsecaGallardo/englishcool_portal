import { NextResponse } from "next/server";
import {
  createSessionToken,
  isAuthConfigured,
  sessionCookieName,
  sessionDurationSeconds,
} from "@/lib/session";
import { setUserPasswordByToken } from "@/lib/userStore";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isAuthConfigured()) {
    return NextResponse.redirect(new URL("/?error=config", request.url), { status: 303 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return new NextResponse("Invalid request.", { status: 400 });
  }

  const token = formData.get("token");
  const password = formData.get("password");
  const confirmPassword = formData.get("confirmPassword");

  if (
    typeof token !== "string" ||
    typeof password !== "string" ||
    typeof confirmPassword !== "string" ||
    !token
  ) {
    return NextResponse.redirect(new URL("/invite?error=invalid", request.url), { status: 303 });
  }

  if (password.length < 8) {
    return NextResponse.redirect(
      new URL(`/invite?token=${encodeURIComponent(token)}&error=length`, request.url),
      { status: 303 }
    );
  }

  if (password !== confirmPassword) {
    return NextResponse.redirect(
      new URL(`/invite?token=${encodeURIComponent(token)}&error=mismatch`, request.url),
      { status: 303 }
    );
  }

  const user = await setUserPasswordByToken(token, password);
  if (!user) {
    return NextResponse.redirect(new URL("/invite?error=expired", request.url), { status: 303 });
  }

  const session = {
    username: user.username,
    role: "student" as const,
    expiresAt: Date.now() + sessionDurationSeconds * 1000,
  };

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
