"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
    activeAttemptProvider,
    modalOpen,
    error,
    openModal,
    closeModal,
    connectProvider,
    disconnect,
    refreshNetwork,
  } = useWallet();

  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const triggerEl = triggerRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 10);

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !connecting) {
        event.preventDefault();
        closeModal();
      }
    }

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      const restoreTarget = triggerEl ?? previousFocusRef.current;
      restoreTarget?.focus?.();
    };
  }, [modalOpen, connecting, closeModal]);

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

  const walletModal =
    mounted && modalOpen
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/65 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wallet-modal-title"
            aria-describedby="wallet-modal-description"
            aria-busy={connecting}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !connecting) {
                closeModal();
              }
            }}
          >
            <div className="relative my-auto max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-elevated sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 id="wallet-modal-title" className="text-base font-bold text-ink">
                    Connect Stellar Testnet Wallet
                  </h2>
                  <p id="wallet-modal-description" className="mt-1 text-xs leading-5 text-muted">
                    Transactions are signed locally by your wallet. GrantLock never asks for
                    secret keys or recovery phrases.
                  </p>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={closeModal}
                  disabled={connecting}
                  className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-ink disabled:opacity-40"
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
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-left transition hover:border-brand hover:bg-brand-subtle/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-ink">Albedo</span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        Recommended
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-5 text-muted">
                      Browser popup signer · Works on desktop & mobile without extensions
                    </p>
                  </div>
                  {connecting && activeAttemptProvider === "albedo" ? (
                    <LoaderCircle size={17} className="shrink-0 animate-spin text-brand" />
                  ) : (
                    <ExternalLink size={16} className="shrink-0 text-slate-400" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => void connectProvider("varial")}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-left transition hover:border-brand hover:bg-brand-subtle/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-ink">
                        Varial (formerly Freighter)
                      </span>
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        Extension
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-5 text-muted">
                      Official Stellar browser extension · Ensure Testnet is selected
                    </p>
                  </div>
                  {connecting && activeAttemptProvider === "varial" ? (
                    <LoaderCircle size={17} className="shrink-0 animate-spin text-brand" />
                  ) : (
                    <ShieldCheck size={16} className="shrink-0 text-slate-400" />
                  )}
                </button>
              </div>

              {connecting && (
                <p className="mt-3 text-xs font-medium text-brand" role="status">
                  Waiting for{" "}
                  {activeAttemptProvider === "albedo" ? "Albedo" : "Varial / Freighter"}{" "}
                  approval…
                </p>
              )}

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-5 text-red-700"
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
                and establish a <span className="font-mono font-semibold">USDC</span>{" "}
                trustline before funding escrows.
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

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
              <span className="hidden sm:inline">
                Wrong network ({networkName || "Unknown"})
              </span>
              <span className="sm:hidden">Wrong net</span>
            </button>
          )}
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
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
            <span className="font-mono text-[11px] font-semibold text-ink sm:hidden">
              {shortenMiddle(address, 4, 3)}
            </span>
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
          ref={triggerRef}
          type="button"
          onClick={openModal}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-ink shadow-sm transition hover:border-brand hover:text-brand sm:px-3.5 sm:text-sm"
        >
          <Wallet size={15} className="text-brand" />
          <span>Connect wallet</span>
        </button>
      )}

      {walletModal}
    </>
  );
}
