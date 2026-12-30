import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawTable = searchParams.get("table")?.trim() || "notes";
  const table = /^[a-zA-Z0-9_]+$/.test(rawTable) ? rawTable : "notes";
  const shouldSelectRows = searchParams.get("select") === "1";

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const hasKey = Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
  );

  if (!supabase || !supabaseUrl || !hasKey) {
    return NextResponse.json({
      connected: false,
      configured: false,
      message:
        "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY) in Vercel.",
    });
  }

  try {
    if (shouldSelectRows) {
      const { data, error } = await supabase.from(table).select("*").limit(20);
      if (error) {
        return NextResponse.json({
          connected: false,
          configured: true,
          url: supabaseUrl,
          table,
          message: error.message,
        });
      }
      return NextResponse.json({
        connected: true,
        configured: true,
        url: supabaseUrl,
        table,
        rows: data ?? [],
        count: data?.length ?? 0,
        message: `Selected ${data?.length ?? 0} row(s) from "${table}".`,
      });
    }

    const { count, error } = await supabase
      .from(table)
      .select("*", { count: "exact", head: true });
    if (error) {
      return NextResponse.json({
        connected: false,
        configured: true,
        url: supabaseUrl,
        table,
        message: error.message,
      });
    }

    return NextResponse.json({
      connected: true,
      configured: true,
      url: supabaseUrl,
      table,
      count: count ?? 0,
      message: `Connected to Supabase table "${table}" (${count ?? 0} rows).`,
    });
  } catch (err) {
    return NextResponse.json({
      connected: false,
      configured: true,
      url: supabaseUrl,
      message: err instanceof Error ? err.message : "Failed to connect to Supabase.",
    });
  }
}
