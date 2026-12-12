"use client";

import { useState } from "react";
import { disconnect, getNetworkDetails, isConnected, requestAccess } from "@stellar/varial-sdk";
import { ChevronDown, LoaderCircle, LogOut, Wallet } from "lucide-react";

type WalletState = {
  address: string;
  network: string;
  networkPassphrase: string;
};

function shortAddress(address: string) {
  return address.length > 14 ? address.slice(0, 6) + "…" + address.slice(-5) : address;
}

export function WalletConnect() {
  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function connect() {
    setLoading(true);
    setError("");
    try {
      const availability = await isConnected();
      if (availability.error) throw new Error(availability.error.message);
      if (!availability.isConnected) {
        throw new Error("Varial (formerly Freighter) wallet extension was not detected. Install or enable it, then try again.");
      }

      const access = await requestAccess();
      if (access.error) throw new Error(access.error.message);
      if (!access.address) throw new Error("Wallet did not return a public address.");

      const networkDetails = await getNetworkDetails();
      if (networkDetails.error) throw new Error(networkDetails.error.message);

      setWallet({
        address: access.address,
        network: networkDetails.network,
        networkPassphrase: networkDetails.networkPassphrase
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Wallet connection failed.");
    } finally {
      setLoading(false);
    }
  }

  async function disconnectWallet() {
    setLoading(true);
    setError("");
    try {
      const result = await disconnect();
      if (result.error) throw new Error(result.error.message);
      setWallet(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not disconnect wallet.");
    } finally {
      setLoading(false);
    }
  }

  const isTestnet = wallet?.networkPassphrase === "Test SDF Network ; September 2015";

  return (
    <div className="wallet-control">
      {wallet ? (
        <div className="wallet-connected">
          <span className={isTestnet ? "wallet-status-dot" : "wallet-status-dot warning"} />
          <div className="wallet-address">
            <strong>{shortAddress(wallet.address)}</strong>
            <small>{wallet.network || (isTestnet ? "TESTNET" : "Connected")}</small>
          </div>
          <button className="wallet-disconnect" onClick={disconnectWallet} disabled={loading} aria-label="Disconnect wallet" title="Disconnect wallet">
            {loading ? <LoaderCircle size={15} className="spin" /> : <LogOut size={15} />}
          </button>
        </div>
      ) : (
        <button className="wallet-button" onClick={connect} disabled={loading}>
          {loading ? <LoaderCircle size={15} className="spin" /> : <Wallet size={15} />}
          {loading ? "Connecting…" : "Connect wallet"}
          {!loading && <ChevronDown size={13} />}
        </button>
      )}
      {error && <div className="wallet-error" role="alert">{error}</div>}
      {wallet && !isTestnet && <div className="wallet-error" role="status">Switch your wallet to Stellar Testnet before using GrantLock escrow actions.</div>}
    </div>
  );
}
