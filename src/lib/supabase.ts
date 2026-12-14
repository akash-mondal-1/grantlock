import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "./supabase/config";

const { url, anonKey, configured } = getSupabasePublicEnv();

export const isSupabaseConfigured = configured;

export const supabase = configured ? createClient(url, anonKey) : null;
