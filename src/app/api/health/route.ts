import { NextResponse } from "next/server";
import {
  getAiKeyStatus,
  isServiceRoleConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

export async function GET() {
  const supabaseReady = isSupabaseConfigured() && isServiceRoleConfigured();
  return NextResponse.json({
    ok: true,
    databaseMode: supabaseReady ? "supabase" : "local_sqlite",
    supabaseConfigured: isSupabaseConfigured(),
    serviceRoleConfigured: isServiceRoleConfigured(),
    clerkConfigured: Boolean(
      process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() &&
        process.env.CLERK_SECRET_KEY?.trim()
    ),
    ai: getAiKeyStatus(),
    timestamp: new Date().toISOString(),
  });
}
