"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type WalletProviderId = "albedo" | "varial";

export interface WalletContextValue {
  address: string | null;
  providerId: WalletProviderId | null;
  providerName: string | null;
  networkName: string | null;
  networkPassphrase: string | null;
  isTestnet: boolean;
  connecting: boolean;
  activeAttemptProvider: WalletProviderId | null;
  modalOpen: boolean;
  error: string | null;
  openModal: () => void;
  closeModal: () => void;
  clearError: () => void;
  connectProvider: (provider: WalletProviderId) => Promise<void>;
  disconnect: () => Promise<void>;
  refreshNetwork: () => Promise<void>;
  signXdr: (unsignedXdr: string, expectedSigner?: string) => Promise<string>;
}

const TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";
const STORAGE_KEY = "grantlock_wallet_session";

const WalletContext = createContext<WalletContextValue | null>(null);

let kitInitialized = false;
let albedoModuleInstance: import("@creit.tech/stellar-wallets-kit/modules/albedo").AlbedoModule | null =
  null;
let varialModuleInstance: import("@creit.tech/stellar-wallets-kit/modules/varial").VarialModule | null =
  null;

async function ensureKitReady() {
  const [{ StellarWalletsKit }, { AlbedoModule }, { VarialModule }, { Networks }] =
    await Promise.all([
      import("@creit.tech/stellar-wallets-kit/sdk"),
      import("@creit.tech/stellar-wallets-kit/modules/albedo"),
      import("@creit.tech/stellar-wallets-kit/modules/varial"),
      import("@creit.tech/stellar-wallets-kit/types"),
    ]);

  if (!kitInitialized) {
    albedoModuleInstance = new AlbedoModule();
    varialModuleInstance = new VarialModule();
    StellarWalletsKit.init({
      network: Networks.TESTNET,
      modules: [albedoModuleInstance, varialModuleInstance],
    });
    kitInitialized = true;
  }

  return {
    StellarWalletsKit,
    Networks,
    albedo: albedoModuleInstance!,
    varial: varialModuleInstance!,
  };
}

function normalizeWalletError(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : String(err || fallback);
  const lower = msg.toLowerCase();
  if (
    lower.includes("reject") ||
    lower.includes("declin") ||
    lower.includes("cancel") ||
    lower.includes("closed") ||
    lower.includes("abort")
  ) {
    return "Signature or wallet request was cancelled by the user.";
  }
  if (lower.includes("not installed") || lower.includes("not found")) {
    return "Wallet extension was not detected. Install Varial (Freighter) or use Albedo web signer.";
  }
  if (lower.includes("popup") && lower.includes("block")) {
    return "Browser blocked the Albedo popup window. Allow popups for this site and try again.";
  }
  return msg || fallback;
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [providerId, setProviderId] = useState<WalletProviderId | null>(null);
  const [networkName, setNetworkName] = useState<string | null>(null);
  const [networkPassphrase, setNetworkPassphrase] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [activeAttemptProvider, setActiveAttemptProvider] =
    useState<WalletProviderId | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const connectInFlightRef = useRef(false);

  const isTestnet = useMemo(() => {
    if (!address) return true;
    if (!networkPassphrase) return true;
    return networkPassphrase === TESTNET_PASSPHRASE;
  }, [address, networkPassphrase]);

  const providerName = useMemo(() => {
    if (providerId === "albedo") return "Albedo";
    if (providerId === "varial") return "Varial / Freighter";
    return null;
  }, [providerId]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as {
        address?: string;
        providerId?: WalletProviderId;
        networkName?: string;
        networkPassphrase?: string;
      };
      if (parsed.address && parsed.providerId) {
        setAddress(parsed.address);
        setProviderId(parsed.providerId);
        setNetworkName(parsed.networkName ?? "TESTNET");
        setNetworkPassphrase(parsed.networkPassphrase ?? TESTNET_PASSPHRASE);
        void ensureKitReady().then(({ StellarWalletsKit, albedo, varial }) => {
          const targetId =
            parsed.providerId === "albedo" ? albedo.productId : varial.productId;
          try {
            StellarWalletsKit.setWallet(targetId);
          } catch {
            // Ignore restore errors
          }
        });
      }
    } catch {
      // Ignore malformed storage
    }
  }, []);

  const connectProvider = useCallback(async (provider: WalletProviderId) => {
    if (connectInFlightRef.current) {
      return;
    }
    connectInFlightRef.current = true;
    setConnecting(true);
    setActiveAttemptProvider(provider);
    setError(null);

    try {
      const { StellarWalletsKit, Networks, albedo, varial } = await ensureKitReady();
      const mod = provider === "albedo" ? albedo : varial;

      if (provider === "varial") {
        const available = await mod.isAvailable();
        if (!available) {
          throw new Error(
            "Varial (Freighter) extension was not detected in this browser. Install/enable the extension or connect with Albedo."
          );
        }
      }

      StellarWalletsKit.setWallet(mod.productId);
      StellarWalletsKit.setNetwork(Networks.TESTNET);

      const addrResult = await mod.getAddress({ skipRequestAccess: false });
      if (!addrResult?.address) {
        throw new Error("Wallet did not return a Stellar public address.");
      }

      let netName = "TESTNET";
      let netPass = TESTNET_PASSPHRASE;
      try {
        const net = await mod.getNetwork();
        if (net?.networkPassphrase) {
          netName =
            net.network ||
            (net.networkPassphrase === TESTNET_PASSPHRASE ? "TESTNET" : "OTHER");
          netPass = net.networkPassphrase;
        }
      } catch {
        // Albedo defaults to configured network when signing
      }

      setAddress(addrResult.address);
      setProviderId(provider);
      setNetworkName(netName);
      setNetworkPassphrase(netPass);
      setModalOpen(false);

      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          address: addrResult.address,
          providerId: provider,
          networkName: netName,
          networkPassphrase: netPass,
        })
      );
    } catch (err) {
      setError(normalizeWalletError(err, "Could not connect Stellar wallet."));
    } finally {
      connectInFlightRef.current = false;
      setConnecting(false);
      setActiveAttemptProvider(null);
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      if (kitInitialized) {
        const { StellarWalletsKit } = await ensureKitReady();
        await StellarWalletsKit.disconnect().catch(() => undefined);
      }
    } finally {
      setAddress(null);
      setProviderId(null);
      setNetworkName(null);
      setNetworkPassphrase(null);
      setError(null);
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const refreshNetwork = useCallback(async () => {
    if (!address || !providerId) return;
    try {
      const { albedo, varial } = await ensureKitReady();
      const mod = providerId === "albedo" ? albedo : varial;
      const net = await mod.getNetwork();
      setNetworkName(net.network || "TESTNET");
      setNetworkPassphrase(net.networkPassphrase || TESTNET_PASSPHRASE);
    } catch {
      // Ignore if module does not expose live network query
    }
  }, [address, providerId]);

  const signXdr = useCallback(
    async (unsignedXdr: string, expectedSigner?: string): Promise<string> => {
      if (!address || !providerId) {
        setModalOpen(true);
        throw new Error("Connect a Stellar wallet (Albedo or Varial/Freighter) first.");
      }

      if (expectedSigner && expectedSigner !== address) {
        throw new Error(
          `Role mismatch: this action requires wallet ${expectedSigner}, but ${address} is connected.`
        );
      }

      const { StellarWalletsKit, Networks, albedo, varial } = await ensureKitReady();
      const mod = providerId === "albedo" ? albedo : varial;
      StellarWalletsKit.setWallet(mod.productId);
      StellarWalletsKit.setNetwork(Networks.TESTNET);

      // Re-check network for extension wallets before signing
      if (providerId === "varial") {
        const net = await mod.getNetwork();
        setNetworkName(net.network);
        setNetworkPassphrase(net.networkPassphrase);
        if (net.networkPassphrase && net.networkPassphrase !== Networks.TESTNET) {
          throw new Error(
            `Wallet is on ${net.network || "another network"}. Switch your wallet to Stellar Testnet before signing.`
          );
        }
      }

      try {
        const signed = await StellarWalletsKit.signTransaction(unsignedXdr, {
          networkPassphrase: Networks.TESTNET,
          address,
        });
        if (!signed?.signedTxXdr) {
          throw new Error("Wallet returned an empty signed transaction.");
        }
        return signed.signedTxXdr;
      } catch (err) {
        throw new Error(normalizeWalletError(err, "Wallet signature failed."));
      }
    },
    [address, providerId]
  );

  const value: WalletContextValue = {
    address,
    providerId,
    providerName,
    networkName,
    networkPassphrase,
    isTestnet,
    connecting,
    activeAttemptProvider,
    modalOpen,
    error,
    openModal: () => {
      setError(null);
      setModalOpen(true);
    },
    closeModal: () => {
      if (!connectInFlightRef.current) {
        setModalOpen(false);
      }
    },
    clearError: () => setError(null),
    connectProvider,
    disconnect,
    refreshNetwork,
    signXdr,
  };

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error("useWallet must be used inside WalletProvider");
  }
  return ctx;
}
