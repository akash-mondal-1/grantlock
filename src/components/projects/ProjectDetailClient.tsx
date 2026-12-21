"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  CircleDollarSign,
  ExternalLink,
  FileUp,
  LoaderCircle,
  Lock,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusBadge, milestoneTone, projectTone } from "@/components/ui/StatusBadge";
import { useWallet } from "@/components/wallet/WalletContext";
import {
  WalletReadiness,
  type WalletReadinessData,
} from "@/components/wallet/WalletReadiness";
import type {
  AuditEvent,
  EvidenceRecord,
  Milestone,
  Project,
  TransactionRecord,
} from "@/types/grantlock";

function txExplorerUrl(hash: string) {
  return `https://stellar.expert/explorer/testnet/tx/${encodeURIComponent(hash)}`;
}

function contractExplorerUrl(id: string) {
  return `https://stellar.expert/explorer/testnet/contract/${encodeURIComponent(id)}`;
}

type PendingTxConfirm =
  | { kind: "deploy" }
  | { kind: "fund"; amount: number }
  | { kind: "milestone_status"; milestone: Milestone }
  | { kind: "approve"; milestone: Milestone }
  | { kind: "release"; milestone: Milestone };

export function ProjectDetailClient({
  project,
  milestones,
  evidence,
  transactions,
  auditEvents,
  userRole,
}: {
  project: Project;
  milestones: Milestone[];
  evidence: EvidenceRecord[];
  transactions: TransactionRecord[];
  auditEvents: AuditEvent[];
  userRole: string;
}) {
  const router = useRouter();
  const { address, isTestnet, openModal, signXdr } = useWallet();

  const [fundAmount, setFundAmount] = useState(String(Number(project.goal_amount)));
  const [confirmState, setConfirmState] = useState<PendingTxConfirm | null>(null);
  const [txBusy, setTxBusy] = useState(false);
  const [txBanner, setTxBanner] = useState<{
    tone: "success" | "warning" | "error";
    title: string;
    detail: string;
    txHash?: string;
  } | null>(null);

  const [funderReadiness, setFunderReadiness] = useState<WalletReadinessData | null>(null);
  const [providerReadiness, setProviderReadiness] = useState<WalletReadinessData | null>(
    null
  );

  const [twLiveState, setTwLiveState] = useState<{
    loading: boolean;
    balance?: number;
    available?: boolean;
    error?: string;
  }>({ loading: false });

  // Evidence upload state per milestone
  const [uploadMilestoneId, setUploadMilestoneId] = useState<string | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadNotes, setUploadNotes] = useState("");
  const [uploading, setUploading] = useState(false);

  const reconciledRef = useRef<Set<string>>(new Set());

  // Automatically reconcile any pending ('submitted') transactions on mount/refresh
  useEffect(() => {
    const pendingTxs = transactions.filter(
      (tx) =>
        tx.verification_status === "submitted" && !reconciledRef.current.has(tx.tx_hash)
    );
    if (pendingTxs.length === 0) return;

    let cancelled = false;
    void (async () => {
      let anyVerified = false;
      for (const tx of pendingTxs) {
        reconciledRef.current.add(tx.tx_hash);
        try {
          const res = await fetch("/api/trustless-work/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ projectId: project.id, txHash: tx.tx_hash }),
          });
          const json = await res.json();
          if (res.ok && json.ok && json.data?.verification?.verified) {
            anyVerified = true;
          }
        } catch {
          // Non-fatal: manual Verify now button remains available
        }
      }
      if (!cancelled && anyVerified) {
        router.refresh();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [transactions, project.id, router]);

  async function handleRefreshTrustlessWork() {
    if (!project.escrow_contract_id) return;
    setTwLiveState({ loading: true });
    try {
      const res = await fetch(
        `/api/trustless-work/escrow?contractId=${encodeURIComponent(
          project.escrow_contract_id
        )}`
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Could not load Trustless Work state.");
      }
      setTwLiveState({
        loading: false,
        available: json.data.available,
        balance: json.data.escrow?.balance,
        error: json.data.error,
      });
    } catch (err) {
      setTwLiveState({
        loading: false,
        available: false,
        error: err instanceof Error ? err.message : "Trustless Work unavailable.",
      });
    }
  }

  async function handleVerifyPendingTx(txHash: string) {
    setTxBusy(true);
    try {
      const res = await fetch("/api/trustless-work/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: project.id, txHash }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Verification failed.");
      }
      const verified = Boolean(json.data.verification?.verified);
      setTxBanner({
        tone: verified ? "success" : "warning",
        title: verified
          ? "Transaction confirmed on Stellar Testnet"
          : "Transaction not yet confirmed on Horizon",
        detail: verified
          ? `Verified in ledger #${json.data.verification.ledger ?? "—"}.`
          : json.data.verification?.error || "Still awaiting Testnet ledger confirmation.",
        txHash,
      });
      router.refresh();
    } catch (err) {
      setTxBanner({
        tone: "error",
        title: "Verification check failed",
        detail: err instanceof Error ? err.message : "Could not check transaction.",
      });
    } finally {
      setTxBusy(false);
    }
  }

  async function executeSignedWorkflow() {
    if (!confirmState) return;
    if (!address) {
      setConfirmState(null);
      openModal();
      return;
    }
    if (!isTestnet) {
      setTxBanner({
        tone: "error",
        title: "Wrong Stellar network",
        detail: "Switch your wallet to Stellar Testnet before signing escrow transactions.",
      });
      setConfirmState(null);
      return;
    }

    setTxBusy(true);
    setTxBanner(null);

    try {
      let prepareEndpoint = "";
      let prepareBody: Record<string, unknown> = {};
      let actionType = "";
      let milestoneId: string | undefined;
      let expectedSigner: string | undefined;
      let amount: number | undefined;

      if (confirmState.kind === "deploy") {
        prepareEndpoint = "/api/trustless-work/deploy";
        prepareBody = { projectId: project.id, signerWallet: address };
        actionType = "deploy_escrow";
      } else if (confirmState.kind === "fund") {
        prepareEndpoint = "/api/trustless-work/fund";
        prepareBody = {
          projectId: project.id,
          signerWallet: address,
          amount: confirmState.amount,
        };
        actionType = "fund_escrow";
        amount = confirmState.amount;
      } else if (confirmState.kind === "milestone_status") {
        prepareEndpoint = "/api/trustless-work/milestone-status";
        prepareBody = {
          projectId: project.id,
          milestoneId: confirmState.milestone.id,
          serviceProviderWallet: address,
          newStatus: "Completed",
        };
        actionType = "change_milestone_status";
        milestoneId = confirmState.milestone.id;
        expectedSigner = project.provider_wallet;
      } else if (confirmState.kind === "approve") {
        prepareEndpoint = "/api/trustless-work/approve";
        prepareBody = {
          projectId: project.id,
          milestoneId: confirmState.milestone.id,
          approverWallet: address,
        };
        actionType = "approve_milestone";
        milestoneId = confirmState.milestone.id;
        expectedSigner = project.approver_wallet;
      } else if (confirmState.kind === "release") {
        prepareEndpoint = "/api/trustless-work/release";
        prepareBody = {
          projectId: project.id,
          milestoneId: confirmState.milestone.id,
          releaseSignerWallet: address,
        };
        actionType = "release_milestone_funds";
        milestoneId = confirmState.milestone.id;
        expectedSigner = project.release_signer_wallet;
        amount = Number(confirmState.milestone.amount);
      }

      const prepRes = await fetch(prepareEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prepareBody),
      });
      const prepJson = await prepRes.json();
      if (!prepRes.ok || !prepJson.ok) {
        throw new Error(prepJson.error?.message || "Failed to prepare Trustless Work XDR.");
      }

      const unsignedXdr = prepJson.data.unsignedTransaction as string;
      const signedXdr = await signXdr(unsignedXdr, expectedSigner);

      const submitRes = await fetch("/api/trustless-work/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          milestoneId: milestoneId ?? null,
          actionType,
          signerWallet: address,
          signedXdr,
          amount,
        }),
      });
      const submitJson = await submitRes.json();
      if (!submitRes.ok || !submitJson.ok) {
        throw new Error(submitJson.error?.message || "Failed to submit signed transaction.");
      }

      const verified = Boolean(submitJson.data.verification?.verified);
      setTxBanner({
        tone: verified ? "success" : "warning",
        title: verified
          ? "Transaction verified on Stellar Testnet"
          : "Transaction submitted — awaiting Horizon confirmation",
        detail: verified
          ? `Confirmed on ledger #${submitJson.data.verification.ledger ?? "—"}.`
          : "Submitted via Trustless Work. Click 'Verify on Horizon' below if confirmation takes a few seconds.",
        txHash: submitJson.data.txHash,
      });

      setConfirmState(null);
      router.refresh();
    } catch (err) {
      setTxBanner({
        tone: "error",
        title: "Escrow transaction was not completed",
        detail: err instanceof Error ? err.message : "Transaction failed.",
      });
      setConfirmState(null);
    } finally {
      setTxBusy(false);
    }
  }

  async function handleEvidenceUpload(e: React.FormEvent, milestoneId: string) {
    e.preventDefault();
    if (!uploadFile) return;

    setUploading(true);
    setTxBanner(null);

    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("milestoneId", milestoneId);
      formData.append("notes", uploadNotes);
      if (address) {
        formData.append("uploaderWallet", address);
      }

      const res = await fetch(`/api/projects/${project.id}/evidence`, {
        method: "POST",
        headers: {},
        body: formData,
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Evidence upload failed.");
      }

      setUploadMilestoneId(null);
      setUploadFile(null);
      setUploadNotes("");
      setTxBanner({
        tone: "success",
        title: "Private evidence uploaded & SHA-256 anchored",
        detail: `Digest: ${json.data.sha256Hash}`,
      });
      router.refresh();
    } catch (err) {
      setTxBanner({
        tone: "error",
        title: "Evidence upload failed",
        detail: err instanceof Error ? err.message : "Could not upload evidence.",
      });
    } finally {
      setUploading(false);
    }
  }

  const releasedTotal = milestones
    .filter((m) => m.status === "released")
    .reduce((acc, m) => acc + Number(m.amount), 0);

  return (
    <div className="space-y-6">
      {/* Status / Transaction Banner */}
      {txBanner && (
        <div
          role="status"
          className={`rounded-2xl border p-4 ${
            txBanner.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : txBanner.tone === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-950"
                : "border-red-200 bg-red-50 text-red-950"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold">{txBanner.title}</p>
              <p className="mt-0.5 text-xs opacity-90">{txBanner.detail}</p>
            </div>
            {txBanner.txHash && (
              <div className="flex items-center gap-2">
                <a
                  href={txExplorerUrl(txBanner.txHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-current/20 bg-white/70 px-3 py-1.5 font-mono text-xs font-semibold hover:bg-white"
                >
                  Stellar Expert <ExternalLink size={12} />
                </a>
                {txBanner.tone === "warning" && (
                  <button
                    type="button"
                    onClick={() => void handleVerifyPendingTx(txBanner.txHash!)}
                    disabled={txBusy}
                    className="rounded-xl bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900"
                  >
                    Verify on Horizon
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Project Header Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge tone={projectTone(project.status)} label={project.status} />
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                {project.engagement_id}
              </span>
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                Multi-Release Escrow
              </span>
            </div>
            <h2 className="mt-3 text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {project.name}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">{project.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/projects/${project.id}/review`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-slate-50"
            >
              <ShieldCheck size={14} className="text-brand" />
              Evidence Review Queue
            </Link>
            {project.is_public && (
              <Link
                href={`/transparency/${project.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-midnight px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Public Transparency <ArrowUpRight size={14} />
              </Link>
            )}
          </div>
        </div>

        {/* Financial & Contract Summary */}
        <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs text-muted">Target Budget</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-ink">
              {Number(project.goal_amount).toLocaleString()} {project.asset_code}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs text-muted">Verified Funded</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-emerald-700">
              {Number(project.funded_amount).toLocaleString()} {project.asset_code}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs text-muted">Verified Released</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-ink">
              {releasedTotal.toLocaleString()} {project.asset_code}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs text-muted">Escrow Contract</p>
            {project.escrow_contract_id ? (
              <div className="mt-1.5 flex items-center gap-2">
                <CopyButton value={project.escrow_contract_id} />
                <a
                  href={contractExplorerUrl(project.escrow_contract_id)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-brand hover:underline"
                  title="Inspect contract on Stellar Expert Testnet"
                >
                  <ExternalLink size={14} />
                </a>
              </div>
            ) : (
              <p className="mt-1 text-xs font-semibold text-amber-700">
                Not yet deployed on-chain
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Escrow Deployment & Funding Control Panel */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Deploy or Live State */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-ink">
                1. Trustless Work Escrow Contract
              </h3>
              <p className="mt-1 text-xs text-muted">
                Deploy the non-custodial multi-release contract using your connected NGO
                wallet.
              </p>
            </div>
            {project.escrow_contract_id && (
              <button
                type="button"
                onClick={() => void handleRefreshTrustlessWork()}
                disabled={twLiveState.loading}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw
                  size={13}
                  className={twLiveState.loading ? "animate-spin" : ""}
                />
                Sync live state
              </button>
            )}
          </div>

          {!project.escrow_contract_id ? (
            <div className="mt-4 space-y-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
              <p className="text-xs leading-5 text-slate-700">
                Ready to deploy a multi-release Soroban escrow for{" "}
                <strong>
                  {Number(project.goal_amount).toLocaleString()} {project.asset_code}
                </strong>{" "}
                across <strong>{milestones.length} milestones</strong>.
              </p>
              {providerReadiness && !providerReadiness.hasTrustline && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  <span>
                    Provider/receiver wallet has not enabled {project.asset_code} yet.
                    Trustless Work requires the receiver trustline before deployment.
                  </span>
                </div>
              )}
              <button
                type="button"
                disabled={
                  txBusy ||
                  userRole !== "owner" ||
                  Boolean(providerReadiness && !providerReadiness.hasTrustline)
                }
                onClick={() => setConfirmState({ kind: "deploy" })}
                className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Rocket size={14} />
                Deploy escrow on Stellar Testnet
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-emerald-900">
                  Deployed Contract Verified
                </span>
                <a
                  href={contractExplorerUrl(project.escrow_contract_id)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
                >
                  View contract <ExternalLink size={12} />
                </a>
              </div>
              {twLiveState.available !== undefined && (
                <p className="text-emerald-900/90">
                  {twLiveState.available
                    ? `Trustless Work live balance: ${twLiveState.balance ?? 0} ${project.asset_code}`
                    : twLiveState.error || "Live Trustless Work query unavailable."}
                </p>
              )}
            </div>
          )}

          {/* Role mapping quick reference */}
          <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Service Provider</dt>
              <dd className="flex items-center gap-1.5">
                <CopyButton value={project.provider_wallet} />
                {address === project.provider_wallet && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                    You
                  </span>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Approver</dt>
              <dd className="flex items-center gap-1.5">
                <CopyButton value={project.approver_wallet} />
                {address === project.approver_wallet && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                    You
                  </span>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Release Signer</dt>
              <dd className="flex items-center gap-1.5">
                <CopyButton value={project.release_signer_wallet} />
                {address === project.release_signer_wallet && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                    You
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </div>

        {/* Fund Escrow */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div>
            <h3 className="text-base font-bold text-ink">2. Fund Escrow Contract</h3>
            <p className="mt-1 text-xs text-muted">
              Verify {project.asset_code} trustline & balance via Horizon Testnet, then
              deposit escrow funds.
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[160px] flex-1">
              <label className="block text-xs font-semibold text-slate-700">
                Funding Amount ({project.asset_code})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={fundAmount}
                onChange={(e) => setFundAmount(e.target.value)}
                className="tabular-nums mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-brand"
              />
            </div>
            <button
              type="button"
              disabled={
                !project.escrow_contract_id ||
                txBusy ||
                Number(fundAmount) <= 0 ||
                Boolean(
                  funderReadiness &&
                    (!funderReadiness.hasTrustline ||
                      Number(funderReadiness.assetBalance) < Number(fundAmount))
                )
              }
              onClick={() =>
                setConfirmState({ kind: "fund", amount: Number(fundAmount) })
              }
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CircleDollarSign size={15} />
              Fund escrow
            </button>
          </div>
          {!project.escrow_contract_id && (
            <p className="mt-2 text-[11px] text-muted">
              Deploy the escrow contract in Step 1 before funding.
            </p>
          )}
          {funderReadiness &&
            funderReadiness.accountExists &&
            (!funderReadiness.hasTrustline ||
              Number(funderReadiness.assetBalance) < Number(fundAmount)) && (
              <p className="mt-2 text-[11px] font-semibold text-amber-800">
                {!funderReadiness.hasTrustline
                  ? `Enable ${project.asset_code} on your connected wallet below before funding.`
                  : `Connected wallet balance (${Number(funderReadiness.assetBalance).toFixed(
                      2
                    )} ${project.asset_code}) is below ${fundAmount} ${project.asset_code}. Use Get Testnet ${project.asset_code} below.`}
              </p>
            )}
        </div>
      </section>

      {/* Live Stellar Wallet Readiness Panels */}
      <section className="grid gap-6 lg:grid-cols-2">
        <WalletReadiness
          label="Connected Wallet Readiness (Funder / Signer)"
          roleHint="Used to sign escrow deployment, funding, approval, or release"
          assetCode={project.asset_code === "EURC" ? "EURC" : "USDC"}
          requiredAmount={Number(fundAmount) || Number(project.goal_amount)}
          onStatusChange={setFunderReadiness}
        />
        <WalletReadiness
          address={project.provider_wallet}
          label="Service Provider / Receiver Readiness"
          roleHint="Provider wallet can connect and click Enable USDC here before deploy"
          assetCode={project.asset_code === "EURC" ? "EURC" : "USDC"}
          onStatusChange={setProviderReadiness}
        />
      </section>

      {/* Milestones List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-ink">
              3. Milestones & Evidence Workflow
            </h3>
            <p className="text-xs text-muted">
              Evidence files are private. Only SHA-256 digests and verified release hashes
              leave your organisation.
            </p>
          </div>
          <Link
            href={`/projects/${project.id}/review`}
            className="text-xs font-semibold text-brand hover:underline"
          >
            Open dedicated reviewer view →
          </Link>
        </div>

        <div className="mt-5 space-y-4">
          {milestones.map((m) => {
            const msEvidence = evidence.filter((ev) => ev.milestone_id === m.id);
            const isUploadOpen = uploadMilestoneId === m.id;

            return (
              <div
                key={m.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-brand">
                        M{String(m.sequence).padStart(2, "0")}
                      </span>
                      <h4 className="text-sm font-bold text-ink">{m.title}</h4>
                      <StatusBadge tone={milestoneTone(m.status)} label={m.status} />
                    </div>
                    <p className="mt-1.5 text-xs leading-5 text-muted">{m.description}</p>
                  </div>
                  <div className="text-right">
                    <p className="tabular-nums text-base font-bold text-ink">
                      {Number(m.amount).toLocaleString()} {project.asset_code}
                    </p>
                    <p className="font-mono text-[11px] text-muted">
                      Receiver: {m.receiver_wallet.slice(0, 6)}…
                      {m.receiver_wallet.slice(-4)}
                    </p>
                  </div>
                </div>

                {/* Evidence Hash & Rejection Note */}
                {m.evidence_hash && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
                    <Lock size={13} className="text-emerald-600" />
                    <span className="font-semibold text-slate-700">
                      Private evidence SHA-256:
                    </span>
                    <CopyButton value={m.evidence_hash} label={m.evidence_hash.slice(0, 18) + "…"} />
                    <span className="text-[11px] text-muted">
                      ({msEvidence.length} file{msEvidence.length === 1 ? "" : "s"})
                    </span>
                  </div>
                )}

                {m.status === "rejected" && m.rejection_reason && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    <strong>Revision requested:</strong> {m.rejection_reason}
                  </div>
                )}

                {m.transaction_hash && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-emerald-800">
                    <BadgeCheck size={14} className="text-emerald-600" />
                    <span className="font-semibold">Verified release TX:</span>
                    <a
                      href={txExplorerUrl(m.transaction_hash)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono underline"
                    >
                      {m.transaction_hash.slice(0, 10)}…{m.transaction_hash.slice(-8)}
                      <ExternalLink size={11} />
                    </a>
                  </div>
                )}

                {/* Actions Row */}
                <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-slate-200/80 pt-3.5">
                  {m.status !== "released" && (
                    <button
                      type="button"
                      onClick={() => {
                        setUploadMilestoneId(isUploadOpen ? null : m.id);
                        setUploadFile(null);
                        setUploadNotes("");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-slate-50"
                    >
                      <FileUp size={13} />
                      {m.evidence_hash ? "Upload updated evidence" : "Submit evidence"}
                    </button>
                  )}

                  {project.escrow_contract_id && m.evidence_hash && m.status !== "released" && (
                    <button
                      type="button"
                      disabled={txBusy}
                      onClick={() =>
                        setConfirmState({ kind: "milestone_status", milestone: m })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Anchor status on-chain (Provider)
                    </button>
                  )}

                  {m.evidence_hash && m.status === "submitted" && (
                    <Link
                      href={`/projects/${project.id}/review`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      Review evidence
                    </Link>
                  )}

                  {project.escrow_contract_id &&
                    m.status === "approved" && (
                      <>
                        <button
                          type="button"
                          disabled={txBusy}
                          onClick={() =>
                            setConfirmState({ kind: "approve", milestone: m })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-blue-100"
                        >
                          <CheckCircle2 size={13} />
                          Sign on-chain approval (Approver)
                        </button>
                        <button
                          type="button"
                          disabled={txBusy}
                          onClick={() =>
                            setConfirmState({ kind: "release", milestone: m })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CircleDollarSign size={13} />
                          Release funds (Release Signer)
                        </button>
                      </>
                    )}
                </div>

                {/* Inline Evidence Upload Drawer */}
                {isUploadOpen && (
                  <form
                    onSubmit={(e) => void handleEvidenceUpload(e, m.id)}
                    className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <p className="text-xs font-bold text-ink">
                      Upload Private Delivery Evidence (PDF, PNG, JPEG, WebP, TXT · max
                      10 MB)
                    </p>
                    <input
                      type="file"
                      required
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                      onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-subtle file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand"
                    />
                    <input
                      type="text"
                      value={uploadNotes}
                      onChange={(e) => setUploadNotes(e.target.value)}
                      placeholder="Delivery notes for the NGO reviewer (kept private)"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-brand"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={uploading || !uploadFile}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                      >
                        {uploading ? (
                          <LoaderCircle size={13} className="animate-spin" />
                        ) : (
                          <Upload size={13} />
                        )}
                        Upload & hash evidence
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadMilestoneId(null)}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Transaction Ledger & Audit Events */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <h3 className="text-base font-bold text-ink">Verified Transaction Ledger</h3>
          <p className="mt-1 text-xs text-muted">
            Every transaction hash is verified against Stellar Testnet Horizon.
          </p>
          <div className="mt-4 space-y-3">
            {transactions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-muted">
                No Stellar Testnet transactions submitted yet.
              </p>
            ) : (
              transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold capitalize text-ink">
                        {tx.action_type.replaceAll("_", " ")}
                      </span>
                      <StatusBadge
                        tone={
                          tx.verification_status === "verified"
                            ? "success"
                            : tx.verification_status === "failed"
                              ? "danger"
                              : "warning"
                        }
                        label={tx.verification_status}
                      />
                    </div>
                    <a
                      href={txExplorerUrl(tx.tx_hash)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-brand hover:underline"
                    >
                      {tx.tx_hash.slice(0, 12)}…{tx.tx_hash.slice(-8)}
                      <ExternalLink size={11} />
                    </a>
                  </div>
                  <div className="text-right">
                    {tx.ledger_number && (
                      <p className="font-mono text-[11px] text-slate-600">
                        Ledger #{tx.ledger_number}
                      </p>
                    )}
                    {tx.verification_status === "submitted" && (
                      <button
                        type="button"
                        onClick={() => void handleVerifyPendingTx(tx.tx_hash)}
                        className="mt-1 text-[11px] font-semibold text-amber-800 underline"
                      >
                        Verify now
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <h3 className="text-base font-bold text-ink">Project Audit Trail</h3>
          <p className="mt-1 text-xs text-muted">
            Chronological log of database and blockchain lifecycle events.
          </p>
          <div className="mt-4 space-y-2.5">
            {auditEvents.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-muted">
                No audit events recorded.
              </p>
            ) : (
              auditEvents.slice(0, 12).map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold capitalize text-ink">
                      {ev.event_type.replaceAll("_", " ")}
                    </p>
                    <p className="text-[11px] text-muted" suppressHydrationWarning>
                      {new Date(ev.created_at).toLocaleString()}
                    </p>
                  </div>
                  {ev.tx_hash && (
                    <a
                      href={txExplorerUrl(ev.tx_hash)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[11px] text-brand hover:underline"
                    >
                      TX ↗
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Wallet Signature Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(confirmState)}
        busy={txBusy}
        tone={confirmState?.kind === "release" ? "emerald" : "brand"}
        title={
          confirmState?.kind === "deploy"
            ? "Deploy Multi-Release Escrow"
            : confirmState?.kind === "fund"
              ? "Fund Escrow Contract"
              : confirmState?.kind === "milestone_status"
                ? "Anchor Milestone Status On-Chain"
                : confirmState?.kind === "approve"
                  ? "Sign On-Chain Milestone Approval"
                  : "Release Milestone Funds"
        }
        description={
          confirmState?.kind === "deploy"
            ? "Trustless Work will prepare an unsigned Soroban deployment transaction. Your connected wallet will prompt you to sign."
            : confirmState?.kind === "fund"
              ? "Depositing assets locks funds inside the non-custodial Trustless Work escrow contract on Stellar Testnet."
              : confirmState?.kind === "milestone_status"
                ? "Your service provider wallet will anchor the SHA-256 evidence reference on the escrow contract."
                : confirmState?.kind === "approve"
                  ? "Your approver wallet will record milestone approval on the Trustless Work smart contract."
                  : "Your release signer wallet will authorise releasing the approved milestone funds to the service provider."
        }
        details={
          confirmState?.kind === "fund"
            ? [
                {
                  label: "Amount",
                  value: `${confirmState.amount} ${project.asset_code}`,
                },
                { label: "Connected Signer", value: address || "Not connected", mono: true },
              ]
            : confirmState?.kind === "release"
              ? [
                  {
                    label: "Milestone",
                    value: `M${confirmState.milestone.sequence}: ${confirmState.milestone.title}`,
                  },
                  {
                    label: "Payout",
                    value: `${Number(confirmState.milestone.amount)} ${project.asset_code}`,
                  },
                  {
                    label: "Required Release Signer",
                    value: project.release_signer_wallet,
                    mono: true,
                  },
                ]
              : [
                  { label: "Project", value: project.name },
                  { label: "Network", value: "Stellar Testnet" },
                  { label: "Connected Wallet", value: address || "Not connected", mono: true },
                ]
        }
        onConfirm={() => void executeSignedWorkflow()}
        onClose={() => setConfirmState(null)}
      />
    </div>
  );
}
