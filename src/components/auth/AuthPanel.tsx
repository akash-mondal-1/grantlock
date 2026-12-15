"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  LoaderCircle,
  LogIn,
  LogOut,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function AuthPanel({
  configured,
  userEmail,
  organisationName,
  role,
  onAuthChanged,
}: {
  configured: boolean;
  userEmail: string | null;
  organisationName?: string | null;
  role?: string | null;
  onAuthChanged?: () => void;
}) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const authError = params.get("authError");
      if (authError) {
        setError(authError);
      }
    } catch {
      // Ignore query parse failures
    }
  }, []);

  if (!configured) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 shrink-0 text-amber-700" size={18} />
          <div>
            <h3 className="text-sm font-semibold text-amber-950">
              Supabase configuration required for authentication
            </h3>
            <p className="mt-1 text-xs leading-5 text-amber-900/80">
              Set <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{" "}
              <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in{" "}
              <code className="font-mono">.env.local</code>, then run{" "}
              <code className="font-mono">supabase/schema.sql</code> in your Supabase SQL
              Editor. GrantLock never fakes authenticated sessions when credentials are
              absent.
            </p>
          </div>
        </div>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        throw new Error("Supabase client unavailable.");
      }

      if (mode === "signin") {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        setMessage("Signed in successfully. Reloading workspace…");
        onAuthChanged?.();
        window.location.reload();
      } else {
        const redirectBase =
          (typeof window !== "undefined" ? window.location.origin : "") ||
          process.env.NEXT_PUBLIC_APP_URL ||
          "http://localhost:3000";
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${redirectBase}/auth/callback?next=/dashboard`,
            data: {
              organisation_name: orgName.trim() || undefined,
            },
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          setMessage("Organisation account created and signed in.");
          onAuthChanged?.();
          window.location.reload();
        } else {
          setMessage(
            "Confirmation email sent. Check your inbox to verify your account, then sign in."
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign out.");
      setBusy(false);
    }
  }

  if (userEmail) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <CheckCircle2 size={20} />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">{userEmail}</p>
              <p className="text-xs text-muted">
                {organisationName ? `${organisationName} · ` : ""}
                Role: <span className="font-semibold capitalize text-ink">{role ?? "member"}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {busy ? <LoaderCircle size={14} className="animate-spin" /> : <LogOut size={14} />}
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-ink">
            {mode === "signin" ? "Sign in to GrantLock" : "Create NGO workspace account"}
          </h3>
          <p className="mt-1 text-xs text-muted">
            Authenticated organisation access is enforced with Supabase Auth and PostgreSQL
            Row Level Security.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode("signin")}
            className={`rounded-lg px-3 py-1.5 transition ${
              mode === "signin" ? "bg-white text-ink shadow-sm" : "text-slate-600"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`rounded-lg px-3 py-1.5 transition ${
              mode === "signup" ? "bg-white text-ink shadow-sm" : "text-slate-600"
            }`}
          >
            Sign up
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {mode === "signup" && (
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Organisation name
            </label>
            <input
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="e.g., Seva Water Foundation"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="director@ngo.org"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </p>
        )}
        {message && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
        >
          {busy ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : mode === "signin" ? (
            <LogIn size={16} />
          ) : (
            <UserPlus size={16} />
          )}
          {mode === "signin" ? "Sign in" : "Create workspace account"}
        </button>
      </form>
    </div>
  );
}
