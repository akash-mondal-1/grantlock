"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  Plus,
  ShieldCheck,
  Trash2,
  Wallet,
} from "lucide-react";
import { useWallet } from "@/components/wallet/WalletContext";
import {
  WalletReadiness,
  type WalletReadinessData,
} from "@/components/wallet/WalletReadiness";
import {
  SUPPORTED_TESTNET_ASSETS,
  createProjectSchema,
  isValidStellarPublicKey,
} from "@/lib/validation/schemas";

interface MilestoneDraft {
  id: string;
  title: string;
  description: string;
  amount: string;
}

export function CreateProjectForm({ authenticated }: { authenticated: boolean }) {
  const router = useRouter();
  const { address } = useWallet();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [publicSummary, setPublicSummary] = useState("");
  const [goalAmount, setGoalAmount] = useState("100");
  const [assetCode, setAssetCode] = useState<"USDC" | "EURC">("USDC");
  const [platformFee, setPlatformFee] = useState("0");
  const [approverWallet, setApproverWallet] = useState("");
  const [providerWallet, setProviderWallet] = useState("");
  const [releaseSignerWallet, setReleaseSignerWallet] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [milestones, setMilestones] = useState<MilestoneDraft[]>([
    {
      id: "m-1",
      title: "Site survey and materials procurement",
      description:
        "Complete baseline assessment and procure verified project materials.",
      amount: "40",
    },
    {
      id: "m-2",
      title: "Installation and community handoff",
      description:
        "Finish construction/delivery and submit signed community acceptance proof.",
      amount: "60",
    },
  ]);

  const [step, setStep] = useState<"edit" | "review">("edit");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [providerReadiness, setProviderReadiness] = useState<WalletReadinessData | null>(
    null
  );
  const [ngoReadiness, setNgoReadiness] = useState<WalletReadinessData | null>(null);

  const milestoneSum = useMemo(
    () => milestones.reduce((acc, m) => acc + (Number(m.amount) || 0), 0),
    [milestones]
  );

  const parsedGoal = Number(goalAmount) || 0;
  const amountsMatch =
    parsedGoal > 0 && Math.round(parsedGoal * 1e7) === Math.round(milestoneSum * 1e7);

  function addMilestone() {
    setMilestones((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        title: "",
        description: "",
        amount: "0",
      },
    ]);
  }

  function removeMilestone(id: string) {
    if (milestones.length <= 1) return;
    setMilestones((prev) => prev.filter((m) => m.id !== id));
  }

  function updateMilestone(id: string, field: keyof MilestoneDraft, value: string) {
    setMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, [field]: value } : m))
    );
  }

  function applyConnectedWalletToNgoRoles() {
    if (!address) return;
    if (!approverWallet) setApproverWallet(address);
    if (!releaseSignerWallet) setReleaseSignerWallet(address);
  }

  function buildValidatedPayload() {
    return createProjectSchema.safeParse({
      name,
      description,
      public_summary: publicSummary,
      goal_amount: Number(goalAmount),
      asset_code: assetCode,
      platform_fee: Number(platformFee) || 0,
      provider_wallet: providerWallet,
      approver_wallet: approverWallet,
      release_signer_wallet: releaseSignerWallet,
      is_public: isPublic,
      milestones: milestones.map((m, idx) => ({
        title: m.title,
        description: m.description,
        amount: Number(m.amount),
        sequence: idx + 1,
        receiver_wallet: providerWallet,
      })),
    });
  }

  function handleProceedToReview(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = buildValidatedPayload();
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please fix validation errors.");
      return;
    }
    setStep("review");
  }

  async function handleCreateProject() {
    setBusy(true);
    setError(null);

    const parsed = buildValidatedPayload();
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Validation failed.");
      setBusy(false);
      return;
    }

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Failed to save project.");
      }

      router.push(`/projects/${json.data.project.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create project.");
      setBusy(false);
    }
  }

  const selectedAsset = SUPPORTED_TESTNET_ASSETS[assetCode];

  if (!authenticated) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 text-amber-700" size={18} />
          <div>
            <h2 className="text-sm font-bold text-amber-950">
              Sign in required to create projects
            </h2>
            <p className="mt-1 text-xs leading-5 text-amber-900/80">
              Please sign in on the Dashboard or Settings page with your Supabase
              organisation account before creating projects.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (step === "review") {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-brand">
                Pre-Deployment Summary
              </span>
              <h2 className="mt-1 text-xl font-bold text-ink">{name}</h2>
            </div>
            <button
              type="button"
              onClick={() => setStep("edit")}
              disabled={busy}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Edit details
            </button>
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-600">{description}</p>

          <dl className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted">Target Escrow Amount</dt>
              <dd className="tabular-nums mt-1 text-lg font-bold text-ink">
                {parsedGoal.toLocaleString()} {assetCode}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Stellar Testnet Asset</dt>
              <dd className="mt-1 font-mono text-xs text-slate-700">
                {selectedAsset.code} · {selectedAsset.issuer.slice(0, 8)}…
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Public Transparency Page</dt>
              <dd className="mt-1 text-sm font-semibold text-ink">
                {isPublic ? "Enabled (Approved fields only)" : "Private to NGO"}
              </dd>
            </div>
          </dl>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 p-3.5">
              <p className="text-[11px] font-semibold uppercase text-muted">
                Service Provider (Receiver)
              </p>
              <p className="mt-1 break-all font-mono text-xs text-ink">{providerWallet}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3.5">
              <p className="text-[11px] font-semibold uppercase text-muted">
                NGO Approver
              </p>
              <p className="mt-1 break-all font-mono text-xs text-ink">{approverWallet}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3.5">
              <p className="text-[11px] font-semibold uppercase text-muted">
                Release Signer
              </p>
              <p className="mt-1 break-all font-mono text-xs text-ink">
                {releaseSignerWallet}
              </p>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-bold text-ink">
              Stellar Testnet Readiness Preview
            </h3>
            <p className="mt-1 text-xs text-muted">
              Trustless Work requires the provider/receiver account to exist on Testnet and
              enable {assetCode} before deploying the escrow contract.
            </p>
            <div className="mt-3 grid gap-4 lg:grid-cols-2">
              <WalletReadiness
                address={approverWallet || address}
                label="NGO Approver / Funder Wallet"
                assetCode={assetCode}
                requiredAmount={parsedGoal}
                compact
                onStatusChange={setNgoReadiness}
              />
              <WalletReadiness
                address={providerWallet}
                label="Service Provider / Receiver Wallet"
                assetCode={assetCode}
                compact
                onStatusChange={setProviderReadiness}
              />
            </div>
            {providerReadiness && !providerReadiness.hasTrustline && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                Note: The provider wallet has not enabled {assetCode} yet. You can still save
                this project now and have the provider click <strong>Enable {assetCode}</strong>{" "}
                before deploying the escrow.
              </p>
            )}
            {ngoReadiness && !ngoReadiness.hasTrustline && (
              <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                Note: Your NGO wallet does not have {assetCode} enabled yet — click{" "}
                <strong>Enable {assetCode}</strong> above if connected.
              </p>
            )}
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-bold text-ink">
              Milestones ({milestones.length})
            </h3>
            <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {milestones.map((m, idx) => (
                <div
                  key={m.id}
                  className="flex items-start justify-between gap-4 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-ink">
                      0{idx + 1}. {m.title}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">{m.description}</p>
                  </div>
                  <span className="tabular-nums shrink-0 font-mono text-xs font-bold text-ink">
                    {Number(m.amount).toLocaleString()} {assetCode}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <p className="text-xs text-muted">
              Next step after saving: Deploy the Trustless Work Multi-Release escrow
              contract with your wallet.
            </p>
            <button
              type="button"
              onClick={handleCreateProject}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
            >
              {busy ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <CheckCircle2 size={16} />
              )}
              Save project & continue to escrow deployment
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleProceedToReview} className="space-y-6">
      {/* Core Project Info */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
        <h2 className="text-base font-bold text-ink">1. Community Project Details</h2>
        <p className="mt-1 text-xs text-muted">
          Define the social purpose, target funding amount, and verified Stellar Testnet
          asset.
        </p>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Project name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Rural Solar Microgrid — Sundarbans Phase II"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Social purpose & scope *
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the community beneficiaries, measurable deliverables, and how funds will be accounted for."
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Target funding amount *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={goalAmount}
              onChange={(e) => setGoalAmount(e.target.value)}
              className="tabular-nums mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Verified Trustless Work Testnet Asset *
            </label>
            <select
              value={assetCode}
              onChange={(e) => setAssetCode(e.target.value as "USDC" | "EURC")}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            >
              <option value="USDC">USDC — Circle Stellar Testnet (Recommended)</option>
              <option value="EURC">EURC — Circle Stellar Testnet</option>
            </select>
            <p className="mt-1 font-mono text-[11px] text-muted">
              Issuer: {selectedAsset.issuer.slice(0, 12)}…{selectedAsset.issuer.slice(-6)}
            </p>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Public transparency summary (optional)
            </label>
            <input
              type="text"
              value={publicSummary}
              onChange={(e) => setPublicSummary(e.target.value)}
              placeholder="Concise public-facing summary shown to donors on /transparency/[id]"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 sm:col-span-2">
            <div>
              <p className="text-xs font-semibold text-ink">
                Enable public transparency page
              </p>
              <p className="text-[11px] text-muted">
                Exposes only approved progress, SHA-256 hashes, and verified Stellar
                transactions—never private evidence files.
              </p>
            </div>
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
          </div>
        </div>
      </div>

      {/* Role Wallets */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">
              2. Stellar Testnet Role Mapping
            </h2>
            <p className="mt-1 text-xs text-muted">
              Trustless Work enforces that only the designated wallet can sign each
              lifecycle step.
            </p>
          </div>
          {address && (
            <button
              type="button"
              onClick={applyConnectedWalletToNgoRoles}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-blue-100"
            >
              <Wallet size={13} />
              Fill NGO approver & release with connected wallet
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Service Provider & Receiver Wallet (G…) *
            </label>
            <input
              type="text"
              required
              value={providerWallet}
              onChange={(e) => setProviderWallet(e.target.value.trim())}
              placeholder="G..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
            {providerWallet && !isValidStellarPublicKey(providerWallet) && (
              <p className="mt-1 text-[11px] text-red-600">
                Invalid Stellar Testnet public key checksum or length.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                NGO Approver Wallet (G…) *
              </label>
              <input
                type="text"
                required
                value={approverWallet}
                onChange={(e) => setApproverWallet(e.target.value.trim())}
                placeholder="G..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
              {approverWallet && !isValidStellarPublicKey(approverWallet) && (
                <p className="mt-1 text-[11px] text-red-600">Invalid Stellar G-key.</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Release Signer Wallet (G…) *
              </label>
              <input
                type="text"
                required
                value={releaseSignerWallet}
                onChange={(e) => setReleaseSignerWallet(e.target.value.trim())}
                placeholder="G..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
              {releaseSignerWallet && !isValidStellarPublicKey(releaseSignerWallet) && (
                <p className="mt-1 text-[11px] text-red-600">Invalid Stellar G-key.</p>
              )}
            </div>
          </div>

          <div className="max-w-xs">
            <label className="block text-xs font-semibold text-slate-700">
              Platform Fee (%)
            </label>
            <input
              type="number"
              min="0"
              max="20"
              step="0.1"
              value={platformFee}
              onChange={(e) => setPlatformFee(e.target.value)}
              className="tabular-nums mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </div>

          {/* Live Horizon Readiness Check inside Role Mapping */}
          <div className="grid gap-4 border-t border-slate-100 pt-4 lg:grid-cols-2">
            <WalletReadiness
              address={approverWallet || address}
              label="NGO Wallet Readiness"
              roleHint="Checks XLM balance & asset trustline for funding/approving"
              assetCode={assetCode}
              requiredAmount={parsedGoal > 0 ? parsedGoal : undefined}
              compact
              onStatusChange={setNgoReadiness}
            />
            {isValidStellarPublicKey(providerWallet) ? (
              <WalletReadiness
                address={providerWallet}
                label="Provider / Receiver Readiness"
                roleHint="Must exist on Testnet and enable asset before escrow deploy"
                assetCode={assetCode}
                compact
                onStatusChange={setProviderReadiness}
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-muted">
                <p className="font-semibold text-ink">Provider / Receiver Readiness</p>
                <p className="mt-1">
                  Enter a valid Stellar Testnet <span className="font-mono">G…</span>{" "}
                  address above to inspect live Horizon balance and {assetCode} trustline
                  readiness.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Milestones */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">3. Milestone Schedule</h2>
            <p className="mt-1 text-xs text-muted">
              Milestone amounts must sum exactly to the target escrow amount (
              {parsedGoal.toLocaleString()} {assetCode}).
            </p>
          </div>

          <div
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              amountsMatch
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            Sum: {milestoneSum.toLocaleString()} / {parsedGoal.toLocaleString()}{" "}
            {assetCode}
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {milestones.map((m, idx) => (
            <div
              key={m.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-brand">
                  MILESTONE 0{idx + 1}
                </span>
                {milestones.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeMilestone(m.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                )}
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_160px]">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={m.title}
                    onChange={(e) => updateMilestone(m.id, "title", e.target.value)}
                    placeholder="Deliverable title"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Amount ({assetCode}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={m.amount}
                    onChange={(e) => updateMilestone(m.id, "amount", e.target.value)}
                    className="tabular-nums mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="mt-3">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Acceptance Criteria / Description *
                </label>
                <input
                  type="text"
                  required
                  value={m.description}
                  onChange={(e) => updateMilestone(m.id, "description", e.target.value)}
                  placeholder="What proof is required before funds release?"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand"
                />
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addMilestone}
            className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand"
          >
            <Plus size={14} />
            Add milestone
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover"
        >
          <ShieldCheck size={16} />
          Review funding & role summary
        </button>
      </div>
    </form>
  );
}
