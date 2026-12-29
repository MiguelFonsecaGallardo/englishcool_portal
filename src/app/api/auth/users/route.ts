import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { listStoredUsers } from "@/lib/userStore";

export const runtime = "nodejs";

export async function GET() {
  const session = await getCurrentSession();
  if (!session || session.role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const users = await listStoredUsers();
  return NextResponse.json({ users });
}
