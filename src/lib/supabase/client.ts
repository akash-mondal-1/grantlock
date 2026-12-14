import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "./config";

export function createSupabaseBrowserClient() {
  const { url, anonKey, configured } = getSupabasePublicEnv();
  if (!configured) {
    return null;
  }
  return createBrowserClient(url, anonKey);
}
