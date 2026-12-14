export function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  return {
    url,
    anonKey,
    configured: Boolean(url && anonKey),
  };
}

export function getSupabaseServiceRoleKey(): string {
  if (typeof window !== "undefined") {
    throw new Error("Service role key cannot be accessed in the browser.");
  }
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
}

export const EVIDENCE_BUCKET = "grantlock-evidence";
