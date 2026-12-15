import { FeeBumpTransaction, Networks, TransactionBuilder } from "@stellar/stellar-sdk";

export const STELLAR_TESTNET_PASSPHRASE = Networks.TESTNET;
export const HORIZON_TESTNET_URL = "https://horizon-testnet.stellar.org";
export const SOROBAN_RPC_TESTNET_URL = "https://soroban-testnet.stellar.org";
export const STELLAR_EXPERT_TESTNET_URL = "https://stellar.expert/explorer/testnet";

export function explorerTxUrl(txHash: string): string {
  return `${STELLAR_EXPERT_TESTNET_URL}/tx/${encodeURIComponent(txHash)}`;
}

export function explorerContractUrl(contractId: string): string {
  return `${STELLAR_EXPERT_TESTNET_URL}/contract/${encodeURIComponent(contractId)}`;
}

export function explorerAccountUrl(address: string): string {
  return `${STELLAR_EXPERT_TESTNET_URL}/account/${encodeURIComponent(address)}`;
}

export function computeTxHashFromXdr(
  signedXdr: string,
  networkPassphrase = STELLAR_TESTNET_PASSPHRASE
): string {
  const tx = TransactionBuilder.fromXDR(signedXdr, networkPassphrase);
  return Buffer.from(tx.hash()).toString("hex");
}

export function extractTxSourceAccount(
  signedXdr: string,
  networkPassphrase = STELLAR_TESTNET_PASSPHRASE
): { sourceAccount: string; hasSignatures: boolean } {
  const tx = TransactionBuilder.fromXDR(signedXdr, networkPassphrase);
  if (tx instanceof FeeBumpTransaction) {
    return {
      sourceAccount: tx.innerTransaction.source,
      hasSignatures: tx.signatures.length > 0 || tx.innerTransaction.signatures.length > 0,
    };
  }
  return {
    sourceAccount: tx.source,
    hasSignatures: tx.signatures.length > 0,
  };
}

export interface OnChainTxVerification {
  verified: boolean;
  successful: boolean;
  txHash: string;
  ledger: number | null;
  createdAt: string | null;
  sourceAccount: string | null;
  feeCharged: string | null;
  source: "horizon" | "soroban_rpc" | "unavailable";
  error?: string;
}

export async function verifyTransactionOnChain(
  txHash: string
): Promise<OnChainTxVerification> {
  if (!/^[a-fA-F0-9]{64}$/.test(txHash)) {
    return {
      verified: false,
      successful: false,
      txHash,
      ledger: null,
      createdAt: null,
      sourceAccount: null,
      feeCharged: null,
      source: "unavailable",
      error: "Invalid Stellar transaction hash format.",
    };
  }

  try {
    const res = await fetch(`${HORIZON_TESTNET_URL}/transactions/${txHash}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        successful?: boolean;
        ledger?: number;
        created_at?: string;
        source_account?: string;
        fee_charged?: string;
      };
      return {
        verified: Boolean(data.successful),
        successful: Boolean(data.successful),
        txHash,
        ledger: typeof data.ledger === "number" ? data.ledger : null,
        createdAt: data.created_at ?? null,
        sourceAccount: data.source_account ?? null,
        feeCharged: data.fee_charged ?? null,
        source: "horizon",
      };
    }

    // Fallback to Soroban RPC getTransaction
    const rpcRes = await fetch(SOROBAN_RPC_TESTNET_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getTransaction",
        params: { hash: txHash },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (rpcRes.ok) {
      const rpcJson = (await rpcRes.json()) as {
        result?: { status?: string; ledger?: number; createdAt?: number };
      };
      const status = rpcJson.result?.status;
      if (status === "SUCCESS") {
        return {
          verified: true,
          successful: true,
          txHash,
          ledger: rpcJson.result?.ledger ?? null,
          createdAt: rpcJson.result?.createdAt
            ? new Date(rpcJson.result.createdAt * 1000).toISOString()
            : null,
          sourceAccount: null,
          feeCharged: null,
          source: "soroban_rpc",
        };
      }
      if (status === "FAILED") {
        return {
          verified: false,
          successful: false,
          txHash,
          ledger: rpcJson.result?.ledger ?? null,
          createdAt: null,
          sourceAccount: null,
          feeCharged: null,
          source: "soroban_rpc",
          error: "Transaction failed on Soroban Testnet.",
        };
      }
    }

    return {
      verified: false,
      successful: false,
      txHash,
      ledger: null,
      createdAt: null,
      sourceAccount: null,
      feeCharged: null,
      source: "unavailable",
      error: "Transaction not yet indexed on Stellar Testnet.",
    };
  } catch (error) {
    return {
      verified: false,
      successful: false,
      txHash,
      ledger: null,
      createdAt: null,
      sourceAccount: null,
      feeCharged: null,
      source: "unavailable",
      error: error instanceof Error ? error.message : "Testnet RPC unavailable.",
    };
  }
}

export interface AccountTrustlineStatus {
  accountExists: boolean;
  xlmBalance: string;
  hasTrustline: boolean;
  assetBalance: string;
  error?: string;
}

export async function checkAccountTrustline(
  address: string,
  assetCode: string,
  assetIssuer: string
): Promise<AccountTrustlineStatus> {
  try {
    const res = await fetch(`${HORIZON_TESTNET_URL}/accounts/${address}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (res.status === 404) {
      return {
        accountExists: false,
        xlmBalance: "0",
        hasTrustline: false,
        assetBalance: "0",
        error: "Account is not funded on Stellar Testnet. Fund it via Friendbot first.",
      };
    }

    if (!res.ok) {
      return {
        accountExists: false,
        xlmBalance: "0",
        hasTrustline: false,
        assetBalance: "0",
        error: `Horizon returned HTTP ${res.status}`,
      };
    }

    const account = (await res.json()) as {
      balances?: Array<{
        asset_type: string;
        asset_code?: string;
        asset_issuer?: string;
        balance: string;
      }>;
    };

    const balances = account.balances ?? [];
    const native = balances.find((b) => b.asset_type === "native");
    const assetEntry = balances.find(
      (b) => b.asset_code === assetCode && b.asset_issuer === assetIssuer
    );

    return {
      accountExists: true,
      xlmBalance: native?.balance ?? "0",
      hasTrustline: Boolean(assetEntry),
      assetBalance: assetEntry?.balance ?? "0",
    };
  } catch (error) {
    return {
      accountExists: false,
      xlmBalance: "0",
      hasTrustline: false,
      assetBalance: "0",
      error: error instanceof Error ? error.message : "Failed to inspect Horizon account.",
    };
  }
}
