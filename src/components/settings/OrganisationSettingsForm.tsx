"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LoaderCircle, Save } from "lucide-react";
import { useWallet } from "@/components/wallet/WalletContext";
import type { Organisation } from "@/types/grantlock";

export function OrganisationSettingsForm({
  organisation,
  canEdit,
}: {
  organisation: Organisation;
  canEdit: boolean;
}) {
  const router = useRouter();
  const { address } = useWallet();

  const [name, setName] = useState(organisation.name);
  const [description, setDescription] = useState(organisation.description);
  const [primaryWallet, setPrimaryWallet] = useState(organisation.primary_wallet ?? "");
  const [verifiedPublic, setVerifiedPublic] = useState(organisation.verified_public);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch("/api/organisation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          primary_wallet: primaryWallet.trim() || null,
          verified_public: verifiedPublic,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Failed to update organisation.");
      }
      setMessage("Organisation settings updated.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft"
    >
      <h2 className="text-base font-bold text-ink">Organisation Profile</h2>
      <p className="mt-1 text-xs text-muted">
        Controls how your NGO appears on public transparency pages when approved for
        publication.
      </p>

      <div className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Organisation Name
          </label>
          <input
            type="text"
            required
            disabled={!canEdit}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Mission / Description
          </label>
          <textarea
            rows={3}
            disabled={!canEdit}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand disabled:bg-slate-50"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold text-slate-700">
              Primary Stellar Testnet Wallet (G…)
            </label>
            {address && canEdit && (
              <button
                type="button"
                onClick={() => setPrimaryWallet(address)}
                className="text-[11px] font-semibold text-brand hover:underline"
              >
                Use connected wallet
              </button>
            )}
          </div>
          <input
            type="text"
            disabled={!canEdit}
            value={primaryWallet}
            onChange={(e) => setPrimaryWallet(e.target.value)}
            placeholder="G..."
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs outline-none focus:border-brand disabled:bg-slate-50"
          />
        </div>

        <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
          <span>
            <strong className="block text-ink">
              Publish organisation name on transparency pages
            </strong>
            <span className="text-muted">
              When disabled, donors see “Verified NGO (Name Not Public)”.
            </span>
          </span>
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={verifiedPublic}
            onChange={(e) => setVerifiedPublic(e.target.checked)}
            className="h-4 w-4 accent-brand"
          />
        </label>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
          <CheckCircle2 size={14} /> {message}
        </p>
      )}

      {canEdit && (
        <div className="mt-5">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
          >
            {busy ? <LoaderCircle size={14} className="animate-spin" /> : <Save size={14} />}
            Save settings
          </button>
        </div>
      )}
    </form>
  );
}
