import { NextResponse } from "next/server";
import { getSupabasePublicEnv, getSupabaseServiceRoleKey } from "@/lib/supabase/config";

export const runtime = "nodejs";

export async function GET() {
  const supabaseEnv = getSupabasePublicEnv();
  const checks = {
    trustlessWorkConfigured: Boolean(process.env.TRUSTLESS_WORK_API_KEY?.trim()),
    trustlessWorkBaseUrl:
      process.env.TRUSTLESS_WORK_BASE_URL?.trim() || "https://dev.api.trustlesswork.com",
    supabaseConfigured: supabaseEnv.configured,
    supabaseAdminConfigured: Boolean(supabaseEnv.configured && getSupabaseServiceRoleKey()),
    network: process.env.STELLAR_NETWORK?.trim() || "testnet",
  };

  return NextResponse.json({ status: "ok", checks });
}
