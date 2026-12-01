import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  let destination = "/login";
  try {
    const client = await createSupabaseServerClient();
    const result = await client?.auth.getUser();
    if (result?.data.user && !result.error) destination = "/dashboard?mode=account";
  } catch {
    // The login page remains available when session validation fails.
  }
  return NextResponse.redirect(new URL(destination, request.url), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
