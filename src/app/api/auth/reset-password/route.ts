import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { adminResetUserPassword } from "@/lib/userStore";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { username?: string; email?: string; name?: string; newPassword?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const email = body.email?.trim();
  const name = body.name?.trim();
  const newPassword = body.newPassword ?? "";

  if (!email || !name) {
    return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
  }
  if (newPassword.length < 8) {
    return NextResponse.json(
      { error: "New password must be at least 8 characters long." },
      { status: 400 }
    );
  }

  const updated = await adminResetUserPassword({
    username: body.username,
    email,
    name,
    newPassword,
  });

  if (!updated) {
    return NextResponse.json(
      { error: "Could not reset password for this user." },
      { status: 400 }
    );
  }

  return NextResponse.json({
    username: updated.username,
    message: `Password updated for @${updated.username}`,
  });
}
