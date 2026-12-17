"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useWallet } from "@/components/wallet/WalletContext";
import { isValidStellarPublicKey } from "@/lib/validation/schemas";

export interface WalletReadinessData {
  address: string;
  asset: "USDC" | "EURC";
  issuer: string;
  accountExists: boolean;
  xlmBalance: string;
  subentryCount: number;
  minimumReserveXlm: string;
  hasEnoughXlmForTrustline: boolean;
  hasTrustline: boolean;
  assetBalance: string;
  explorerUrl: string;
  error?: string;
}

export function WalletReadiness({
  address: explicitAddress,
  label = "Stellar Testnet Wallet Readiness",
  roleHint,
  assetCode = "USDC",
  requiredAmount,
  allowEnableTrustline = true,
  compact = false,
  onStatusChange,
}: {
  address?: string | null;
  label?: string;
  roleHint?: string;
  assetCode?: "USDC" | "EURC";
  requiredAmount?: number;
  allowEnableTrustline?: boolean;
  compact?: boolean;
  onStatusChange?: (status: WalletReadinessData | null) => void;
}) {
  const {
    address: connectedAddress,
    isTestnet,
    openModal,
    signXdr,
  } = useWallet();

  const targetAddress = (explicitAddress ?? connectedAddress ?? "").trim();
  const isValidAddr = isValidStellarPublicKey(targetAddress);
  const isConnectedTarget = Boolean(connectedAddress && targetAddress === connectedAddress);

  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<WalletReadinessData | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [enabling, setEnabling] = useState(false);
  const enablingRef = useRef(false);
  const [txResult, setTxResult] = useState<{
    tone: "success" | "error";
    title: string;
    detail: string;
    txHash?: string;
    explorerUrl?: string;
  } | null>(null);

  const refreshStatus = useCallback(async () => {
    if (!isValidAddr) {
      setStatus(null);
      setFetchError(null);
      onStatusChange?.(null);
      return;
    }

    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(
        `/api/stellar/trustline?address=${encodeURIComponent(
          targetAddress
        )}&asset=${encodeURIComponent(assetCode)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Failed to query Horizon Testnet.");
      }
      const next = json.data as WalletReadinessData;
      setStatus(next);
      onStatusChange?.(next);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to query Horizon Testnet.";
      setFetchError(msg);
      setStatus(null);
      onStatusChange?.(null);
    } finally {
      setLoading(false);
    }
  }, [isValidAddr, targetAddress, assetCode, onStatusChange]);

  useEffect(() => {
    setTxResult(null);
    void refreshStatus();
  }, [refreshStatus]);

  async function handleEnableAsset() {
    if (enablingRef.current) return;
    if (!isValidAddr) return;

    if (!connectedAddress) {
      openModal();
      return;
    }

    if (!isTestnet) {
      setTxResult({
        tone: "error",
        title: "Incorrect Stellar network",
        detail:
          "Your connected wallet is not on Stellar Testnet. Switch your wallet to Testnet and retry.",
      });
      return;
    }

    if (!isConnectedTarget) {
      setTxResult({
        tone: "error",
        title: "Wallet signer mismatch",
        detail: `Connect ${targetAddress} in your wallet first to sign ChangeTrust for this account.`,
      });
      return;
    }

    if (status && status.hasTrustline) {
      return;
    }

    enablingRef.current = true;
    setEnabling(true);
    setTxResult(null);

    try {
      // 1. Build genuine ChangeTrust transaction on server
      const prepRes = await fetch("/api/stellar/change-trust/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: targetAddress,
          assetCode,
        }),
      });
      const prepJson = await prepRes.json();
      if (!prepRes.ok || !prepJson.ok) {
        throw new Error(
          prepJson.error?.message || `Failed to prepare ${assetCode} ChangeTrust transaction.`
        );
      }

      // 2. Request signature through connected Albedo or Varial wallet
      const signedXdr = await signXdr(prepJson.data.unsignedXdr, targetAddress);

      // 3. Submit to Stellar Horizon Testnet and independently verify confirmation
      const submitRes = await fetch("/api/stellar/change-trust/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signedXdr,
          expectedAddress: targetAddress,
          assetCode,
        }),
      });
      const submitJson = await submitRes.json();
      if (!submitRes.ok || !submitJson.ok) {
        throw new Error(
          submitJson.error?.message || `Failed to confirm ${assetCode} trustline on Horizon.`
        );
      }

      if (submitJson.data.trustlineStatus) {
        const updated: WalletReadinessData = {
          address: targetAddress,
          asset: assetCode,
          issuer: prepJson.data.assetIssuer,
          ...submitJson.data.trustlineStatus,
        };
        setStatus(updated);
        onStatusChange?.(updated);
      } else {
        await refreshStatus();
      }

      setTxResult({
        tone: "success",
        title: `${assetCode} trustline enabled on Stellar Testnet`,
        detail: `Confirmed in ledger #${submitJson.data.ledger ?? "—"}.`,
        txHash: submitJson.data.txHash,
        explorerUrl: submitJson.data.explorerUrl,
      });
    } catch (err) {
      setTxResult({
        tone: "error",
        title: `Could not enable ${assetCode}`,
        detail:
          err instanceof Error
            ? err.message
            : `Failed to enable ${assetCode} trustline.`,
      });
      // Re-sync live Horizon state in case transaction actually succeeded or state changed
      await refreshStatus();
    } finally {
      enablingRef.current = false;
      setEnabling(false);
    }
  }

  if (!targetAddress) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-xs text-muted">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Wallet size={16} className="text-slate-400" />
            <div>
              <p className="font-semibold text-ink">{label}</p>
              <p className="text-[11px] text-muted">
                Connect a Stellar Testnet wallet to inspect XLM & {assetCode} readiness.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openModal}
            className="rounded-xl bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            Connect wallet
          </button>
        </div>
      </div>
    );
  }

  if (!isValidAddr) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
        Enter a valid 56-character Stellar public key (<span className="font-mono">G…</span>)
        to check Testnet Horizon readiness.
      </div>
    );
  }

  const xlmNum = Number(status?.xlmBalance ?? 0);
  const assetNum = Number(status?.assetBalance ?? 0);
  const balanceSufficient =
    requiredAmount === undefined || !status?.hasTrustline || assetNum >= requiredAmount;
  const fullyReady = Boolean(
    status?.accountExists && status?.hasTrustline && balanceSufficient
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-ink">{label}</h3>
            {loading ? (
              <StatusBadge tone="brand" label="Checking Horizon…" />
            ) : status?.accountExists ? (
              status.hasTrustline ? (
                balanceSufficient ? (
                  <StatusBadge tone="success" label={`${assetCode} Ready`} />
                ) : (
                  <StatusBadge tone="warning" label={`Low ${assetCode} Balance`} />
                )
              ) : (
                <StatusBadge tone="warning" label={`Missing ${assetCode} Trustline`} />
              )
            ) : (
              <StatusBadge tone="danger" label="Unfunded on Testnet" />
            )}
            {isConnectedTarget && (
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-brand">
                Connected Signer
              </span>
            )}
          </div>

          {roleHint && <p className="mt-1 text-[11px] text-muted">{roleHint}</p>}

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <CopyButton value={targetAddress} />
            {status?.explorerUrl && (
              <a
                href={status.explorerUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
              >
                Horizon / Explorer <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void refreshStatus()}
          disabled={loading || enabling}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Wrong Network Warning */}
      {isConnectedTarget && !isTestnet && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
        >
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <span>
            Your connected wallet is not on <strong>Stellar Testnet</strong>. Switch networks
            before signing any trustline or escrow transaction.
          </span>
        </div>
      )}

      {/* Fetch error */}
      {fetchError && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {fetchError}
        </div>
      )}

      {/* Readiness Metrics Grid */}
      {status && (
        <div
          className={`mt-4 grid gap-3 ${
            compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"
          }`}
        >
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] text-muted">Testnet Account</p>
            <p className="mt-1 text-xs font-bold text-ink">
              {status.accountExists ? "Active" : "Not Found (404)"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] text-muted">XLM Balance</p>
            <p className="tabular-nums mt-1 text-xs font-bold text-ink">
              {xlmNum.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              XLM
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] text-muted">{assetCode} Trustline</p>
            <p
              className={`mt-1 text-xs font-bold ${
                status.hasTrustline ? "text-emerald-700" : "text-amber-800"
              }`}
            >
              {status.hasTrustline ? "Enabled" : "Not Enabled"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] text-muted">{assetCode} Balance</p>
            <p className="tabular-nums mt-1 text-xs font-bold text-ink">
              {assetNum.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              {assetCode}
            </p>
          </div>
        </div>
      )}

      {/* Guidance & Action Buttons */}
      {status && !status.accountExists && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-3 text-xs text-red-900">
          <span>
            This address does not exist on Stellar Testnet yet. Fund it with XLM via
            Friendbot first.
          </span>
          <a
            href={`https://lab.stellar.org/account/fund?targetAddress=${encodeURIComponent(
              targetAddress
            )}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3 py-1.5 font-semibold text-white hover:bg-red-800"
          >
            Fund XLM on Friendbot <ExternalLink size={12} />
          </a>
        </div>
      )}

      {status && status.accountExists && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {allowEnableTrustline && !status.hasTrustline && (
              <button
                type="button"
                onClick={() => void handleEnableAsset()}
                disabled={
                  enabling ||
                  !status.hasEnoughXlmForTrustline ||
                  (Boolean(connectedAddress) && !isConnectedTarget) ||
                  !isTestnet
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {enabling ? (
                  <LoaderCircle size={13} className="animate-spin" />
                ) : (
                  <ShieldCheck size={14} />
                )}
                {enabling ? `Signing Enable ${assetCode}…` : `Enable ${assetCode}`}
              </button>
            )}

            <a
              href="https://faucet.circle.com/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
            >
              <Coins size={14} className="text-brand" />
              Get Testnet {assetCode}
              <ExternalLink size={12} />
            </a>
          </div>

          <div className="text-[11px] text-muted">
            {!status.hasTrustline && !status.hasEnoughXlmForTrustline ? (
              <span className="font-semibold text-red-700">
                Insufficient XLM reserve (current min {status.minimumReserveXlm} XLM).
              </span>
            ) : !status.hasTrustline && connectedAddress && !isConnectedTarget ? (
              <span>
                Connect <span className="font-mono">{targetAddress.slice(0, 6)}…</span> to
                sign Enable {assetCode}.
              </span>
            ) : !status.hasTrustline ? (
              <span>Requires 1 wallet ChangeTrust signature (~0.5 XLM reserve).</span>
            ) : requiredAmount !== undefined && assetNum < requiredAmount ? (
              <span className="font-semibold text-amber-800">
                Needs {requiredAmount.toLocaleString()} {assetCode} to fund full escrow
                (select Stellar on Circle Faucet).
              </span>
            ) : fullyReady ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                <CheckCircle2 size={13} /> Ready for Testnet {assetCode} operations
              </span>
            ) : null}
          </div>
        </div>
      )}

      {/* Enable Trustline Transaction Feedback */}
      {txResult && (
        <div
          role={txResult.tone === "error" ? "alert" : "status"}
          className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            txResult.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div>
            <p className="font-bold">{txResult.title}</p>
            <p className="mt-0.5 opacity-90">{txResult.detail}</p>
          </div>
          {txResult.explorerUrl && (
            <a
              href={txResult.explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
            >
              Stellar Expert <ExternalLink size={11} />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
