import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { createOrRefreshInvite, UsernameTakenError } from "@/lib/userStore";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { name?: string; email?: string; username?: string; studentId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const name = body.name?.trim();
  const email = body.email?.trim();
  if (!name || !email) {
    return NextResponse.json({ error: "Name and email are required" }, { status: 400 });
  }

  const rawUsername =
    body.username?.trim() ||
    email.split("@")[0].replace(/[^a-zA-Z0-9_-]/g, "") ||
    `student_${Date.now()}`;

  if (rawUsername.toLowerCase() === "admin" || rawUsername.toLowerCase() === "abril") {
    return NextResponse.json(
      { error: "Reserved username cannot be invited" },
      { status: 400 }
    );
  }

  let user;
  try {
    user = await createOrRefreshInvite({
      username: rawUsername,
      email,
      name,
      studentId: body.studentId,
    });
  } catch (error) {
    if (error instanceof UsernameTakenError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }

  const origin = new URL(request.url).origin;
  const inviteUrl = `${origin}/invite?token=${user.inviteToken}`;
  const subject = encodeURIComponent("Englishcool Academy - Set up your account");
  const mailBody = encodeURIComponent(
    `Hi ${user.name},\n\nYou have been invited to Englishcool Academy by April Fonseca.\n\nYour username: ${user.username}\nSet your password (minimum 8 characters) here:\n${inviteUrl}\n\nSee you in class!`
  );
  const mailtoUrl = `mailto:${encodeURIComponent(user.email)}?subject=${subject}&body=${mailBody}`;

  return NextResponse.json({
    username: user.username,
    inviteUrl,
    mailtoUrl,
  });
}
