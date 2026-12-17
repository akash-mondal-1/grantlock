"use client";

import React, { useState } from "react";
import { WalletReadiness } from "./WalletReadiness";
import { useWallet } from "./WalletContext";

export function SettingsWalletReadiness() {
  const { address } = useWallet();
  const [customAddress, setCustomAddress] = useState("");
  const [assetCode, setAssetCode] = useState<"USDC" | "EURC">("USDC");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-ink">
            Stellar Testnet Wallet Readiness
          </h2>
          <p className="mt-1 text-xs text-muted">
            Check live Horizon Testnet XLM balance, enable USDC/EURC trustlines with
            ChangeTrust, or request Testnet USDC from Circle.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={assetCode}
            onChange={(e) => setAssetCode(e.target.value as "USDC" | "EURC")}
            aria-label="Select Stellar Testnet asset"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink outline-none focus:border-brand"
          >
            <option value="USDC">USDC</option>
            <option value="EURC">EURC</option>
          </select>
        </div>
      </div>

      <WalletReadiness
        label="Connected Wallet Readiness"
        roleHint="Your active Albedo or Varial / Freighter account"
        assetCode={assetCode}
      />

      <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
        <label className="block text-xs font-semibold text-slate-700">
          Inspect another Stellar Testnet wallet (e.g., Service Provider / Approver)
        </label>
        <input
          type="text"
          value={customAddress}
          onChange={(e) => setCustomAddress(e.target.value.trim())}
          placeholder={
            address
              ? "Paste a G... Stellar Testnet address to inspect"
              : "Paste any G... Stellar Testnet address to inspect"
          }
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs outline-none focus:border-brand"
        />
        {customAddress && (
          <div className="mt-3">
            <WalletReadiness
              address={customAddress}
              label="Inspected Wallet Readiness"
              assetCode={assetCode}
              compact
            />
          </div>
        )}
      </div>
    </div>
  );
}
