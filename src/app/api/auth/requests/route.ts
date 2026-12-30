import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import {
  createServerAccessRequest,
  decideServerAccessRequest,
  listServerAccessRequests,
  UsernameTakenError,
} from "@/lib/userStore";

export const runtime = "nodejs";

export async function GET() {
  const session = await getCurrentSession();
  if (!session || session.role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const requests = await listServerAccessRequests();
  return NextResponse.json({ requests });
}

export async function POST(request: Request) {
  let body: {
    name?: string;
    email?: string;
    desiredUsername?: string;
    level?: string;
    password?: string;
    message?: string;
    debug?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const name = body.name?.trim();
  const email = body.email?.trim();
  const desiredUsername = body.desiredUsername?.trim().toLowerCase();
  const password = body.password ?? "";

  if (!name || !email || !desiredUsername) {
    return NextResponse.json(
      { error: "Name, email, and desired username are required." },
      { status: 400 }
    );
  }

  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters long." },
      { status: 400 }
    );
  }

  if (desiredUsername === "admin" || desiredUsername === "abril") {
    return NextResponse.json(
      { error: "That username is reserved. Please choose another one." },
      { status: 400 }
    );
  }

  let created;
  try {
    created = await createServerAccessRequest({
      name,
      email,
      desiredUsername,
      level: body.level?.trim() || "B1 Intermediate",
      password,
      message: body.message,
    });
  } catch (error) {
    if (error instanceof UsernameTakenError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Unable to submit student access request:", error);
    const detailsError = error as Error & {
      code?: string;
      details?: string;
      hint?: string;
    };
    return NextResponse.json(
      {
        error:
          "Registration is temporarily unavailable because the student database could not be reached. Please contact the administrator.",
        ...(body.debug
          ? {
              diagnostic: {
                name: detailsError?.name ?? "UnknownError",
                message: detailsError?.message ?? String(error),
                code: detailsError?.code,
                details: detailsError?.details,
                hint: detailsError?.hint,
              },
            }
          : {}),
      },
      { status: 503 }
    );
  }

  return NextResponse.json({ request: created }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { id?: string; decision?: "accepted" | "rejected" };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.id || (body.decision !== "accepted" && body.decision !== "rejected")) {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  let result;
  try {
    result = await decideServerAccessRequest(body.id, body.decision);
  } catch (error) {
    if (error instanceof UsernameTakenError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
  if (!result) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }

  if (result.invitedUser?.inviteToken) {
    const origin = new URL(request.url).origin;
    const inviteUrl = `${origin}/invite?token=${result.invitedUser.inviteToken}`;
    const subject = encodeURIComponent("Englishcool Academy - Account Approved");
    const mailBody = encodeURIComponent(
      `Hi ${result.invitedUser.name},\n\nYour Englishcool Academy by April Fonseca account has been approved!\n\nYour username: ${result.invitedUser.username}\nSet your password (minimum 8 characters) here:\n${inviteUrl}\n\nSee you in class!`
    );
    const mailtoUrl = `mailto:${encodeURIComponent(result.invitedUser.email)}?subject=${subject}&body=${mailBody}`;

    return NextResponse.json({
      request: result.request,
      inviteUrl,
      mailtoUrl,
    });
  }

  return NextResponse.json({ request: result.request });
}
