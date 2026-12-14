"use client";

import React from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  LoaderCircle,
  LogOut,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { shortenMiddle } from "@/components/ui/CopyButton";
import { useWallet } from "./WalletContext";

export function WalletButton() {
  const {
    address,
    providerName,
    networkName,
    isTestnet,
    connecting,
    modalOpen,
    error,
    openModal,
    closeModal,
    connectProvider,
    disconnect,
    refreshNetwork,
  } = useWallet();

  const [copied, setCopied] = React.useState(false);

  async function copyAddress() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <>
      {address ? (
        <div className="flex items-center gap-2">
          {!isTestnet && (
            <button
              type="button"
              onClick={() => void refreshNetwork()}
              title="Wallet is not on Stellar Testnet. Click to re-check after switching."
              className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700"
            >
              <AlertTriangle size={13} />
              Wrong network ({networkName || "Unknown"})
            </button>
          )}
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm">
            <span
              className={`h-2 w-2 rounded-full ${
                isTestnet ? "bg-emerald-500" : "bg-red-500"
              }`}
            />
            <div className="hidden text-left sm:block">
              <span className="block font-mono text-xs font-semibold text-ink">
                {shortenMiddle(address, 5, 4)}
              </span>
              <span className="block text-[10px] text-muted">
                {providerName} · {isTestnet ? "Testnet" : networkName || "Wrong net"}
              </span>
            </div>
            <button
              type="button"
              onClick={copyAddress}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-ink"
              title="Copy wallet address"
              aria-label="Copy wallet address"
            >
              {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
            </button>
            <button
              type="button"
              onClick={() => void disconnect()}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
              title="Disconnect wallet"
              aria-label="Disconnect wallet"
            >
              <LogOut size={13} />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-ink shadow-sm transition hover:border-brand hover:text-brand sm:text-sm"
        >
          <Wallet size={15} className="text-brand" />
          Connect wallet
        </button>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wallet-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="wallet-modal-title" className="text-base font-bold text-ink">
                  Connect Stellar Testnet Wallet
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Transactions are signed locally by your wallet. GrantLock never asks for
                  secret keys or recovery phrases.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink"
                aria-label="Close wallet dialog"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                disabled={connecting}
                onClick={() => void connectProvider("albedo")}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-left transition hover:border-brand hover:bg-brand-subtle/40 disabled:opacity-60"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-ink">Albedo</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      Recommended
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    Browser popup signer · Works on desktop & mobile without extensions
                  </p>
                </div>
                {connecting ? (
                  <LoaderCircle size={17} className="animate-spin text-brand" />
                ) : (
                  <ExternalLink size={16} className="text-slate-400" />
                )}
              </button>

              <button
                type="button"
                disabled={connecting}
                onClick={() => void connectProvider("varial")}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-left transition hover:border-brand hover:bg-brand-subtle/40 disabled:opacity-60"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-ink">
                      Varial (formerly Freighter)
                    </span>
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      Extension
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    Official Stellar browser extension · Ensure Testnet is selected
                  </p>
                </div>
                {connecting ? (
                  <LoaderCircle size={17} className="animate-spin text-brand" />
                ) : (
                  <ShieldCheck size={16} className="text-slate-400" />
                )}
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {error}
              </div>
            )}

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[11px] leading-5 text-slate-600">
              Need Testnet XLM or USDC? Fund your Testnet address via{" "}
              <a
                href="https://lab.stellar.org/account/fund"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-brand hover:underline"
              >
                Stellar Lab Friendbot
              </a>{" "}
              and establish a{" "}
              <span className="font-mono font-semibold">USDC</span> trustline before
              funding escrows.
            </div>
          </div>
        </div>
      )}
    </>
  );
}
