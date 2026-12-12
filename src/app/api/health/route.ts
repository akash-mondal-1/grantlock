import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const checks = {
    trustlessWorkConfigured: Boolean(process.env.TRUSTLESS_WORK_API_KEY),
    supabaseConfigured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
    network: process.env.STELLAR_NETWORK ?? "testnet",
  };

  return NextResponse.json({ status: "ok", checks });
}
