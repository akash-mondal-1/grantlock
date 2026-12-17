import {
  Account,
  Address,
  Asset,
  BASE_FEE,
  FeeBumpTransaction,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";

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

export interface InspectedChangeTrustXdr {
  outerTxHash: string;
  innerTxHash: string;
  sourceAccount: string;
  assetCode: string;
  assetIssuer: string;
}

export function inspectChangeTrustXdr(
  signedXdr: string,
  expectedAddress: string,
  expectedAssetCode: string,
  expectedAssetIssuer: string,
  networkPassphrase = STELLAR_TESTNET_PASSPHRASE
): InspectedChangeTrustXdr {
  const parsed = TransactionBuilder.fromXDR(signedXdr, networkPassphrase);
  const innerTx = parsed instanceof FeeBumpTransaction ? parsed.innerTransaction : parsed;
  const hasSignatures =
    parsed instanceof FeeBumpTransaction
      ? parsed.signatures.length > 0 || innerTx.signatures.length > 0
      : parsed.signatures.length > 0;

  if (!hasSignatures) {
    throw new HorizonOperationError(
      "UNSIGNED_XDR",
      "Transaction must be signed in your wallet before submission.",
      400
    );
  }

  if (innerTx.source !== expectedAddress) {
    throw new HorizonOperationError(
      "SIGNER_MISMATCH",
      `Signed transaction source (${innerTx.source}) does not match expected wallet (${expectedAddress}).`,
      403
    );
  }

  if (innerTx.operations.length !== 1) {
    throw new HorizonOperationError(
      "INTENT_MISMATCH",
      "ChangeTrust transaction must contain exactly one ChangeTrust operation.",
      400
    );
  }

  const op = innerTx.operations[0];
  if (op.type !== "changeTrust") {
    throw new HorizonOperationError(
      "INTENT_MISMATCH",
      `Expected ChangeTrust operation, received '${op.type}'.`,
      400
    );
  }

  const line = op.line as Asset;
  if (line.code !== expectedAssetCode || line.issuer !== expectedAssetIssuer) {
    throw new HorizonOperationError(
      "INTENT_MISMATCH",
      `ChangeTrust asset (${line.code}:${line.issuer}) does not match expected ${expectedAssetCode}:${expectedAssetIssuer}.`,
      400
    );
  }

  if (op.source && op.source !== expectedAddress) {
    throw new HorizonOperationError(
      "SIGNER_MISMATCH",
      "ChangeTrust operation source account does not match expected wallet.",
      403
    );
  }

  return {
    outerTxHash: Buffer.from(parsed.hash()).toString("hex"),
    innerTxHash: Buffer.from(innerTx.hash()).toString("hex"),
    sourceAccount: innerTx.source,
    assetCode: line.code,
    assetIssuer: line.issuer,
  };
}

export interface InspectedSorobanInvokeXdr {
  outerTxHash: string;
  innerTxHash: string;
  sourceAccount: string;
  hasSignatures: boolean;
  opType: string;
  contractId: string | null;
  functionName: string | null;
}

export function inspectSorobanInvokeXdr(
  signedXdr: string,
  networkPassphrase = STELLAR_TESTNET_PASSPHRASE
): InspectedSorobanInvokeXdr {
  const parsed = TransactionBuilder.fromXDR(signedXdr, networkPassphrase);
  const innerTx = parsed instanceof FeeBumpTransaction ? parsed.innerTransaction : parsed;
  const hasSignatures =
    parsed instanceof FeeBumpTransaction
      ? parsed.signatures.length > 0 || innerTx.signatures.length > 0
      : parsed.signatures.length > 0;

  if (innerTx.operations.length !== 1) {
    throw new HorizonOperationError(
      "INTENT_MISMATCH",
      "Escrow transaction must contain exactly one Soroban operation.",
      400
    );
  }

  const op = innerTx.operations[0];
  let contractId: string | null = null;
  let functionName: string | null = null;

  if (op.type === "invokeHostFunction") {
    const fnObj = (op as { func?: { invokeContract?: { contractAddress?: () => unknown; functionName?: () => unknown } } }).func;
    const invokeContract = fnObj?.invokeContract;
    if (invokeContract) {
      try {
        const scAddr = invokeContract.contractAddress?.();
        if (scAddr) {
          contractId = Address.fromScAddress(scAddr as Parameters<typeof Address.fromScAddress>[0]).toString();
        }
        const fnName = invokeContract.functionName?.();
        if (fnName) {
          functionName = String(fnName);
        }
      } catch {
        // Non-invokeContract host function (e.g. contract deploy)
      }
    }
  }

  return {
    outerTxHash: Buffer.from(parsed.hash()).toString("hex"),
    innerTxHash: Buffer.from(innerTx.hash()).toString("hex"),
    sourceAccount: innerTx.source,
    hasSignatures,
    opType: op.type,
    contractId,
    functionName,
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
  subentryCount: number;
  minimumReserveXlm: string;
  hasEnoughXlmForTrustline: boolean;
  hasTrustline: boolean;
  assetBalance: string;
  explorerUrl: string;
  error?: string;
}

export async function checkAccountTrustline(
  address: string,
  assetCode: string,
  assetIssuer: string
): Promise<AccountTrustlineStatus> {
  const explorerUrl = explorerAccountUrl(address);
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
        subentryCount: 0,
        minimumReserveXlm: "1.00",
        hasEnoughXlmForTrustline: false,
        hasTrustline: false,
        assetBalance: "0",
        explorerUrl,
        error: "Account is not funded on Stellar Testnet. Fund it via Friendbot first.",
      };
    }

    if (!res.ok) {
      return {
        accountExists: false,
        xlmBalance: "0",
        subentryCount: 0,
        minimumReserveXlm: "1.00",
        hasEnoughXlmForTrustline: false,
        hasTrustline: false,
        assetBalance: "0",
        explorerUrl,
        error: `Horizon returned HTTP ${res.status}`,
      };
    }

    const account = (await res.json()) as {
      subentry_count?: number;
      balances?: Array<{
        asset_type: string;
        asset_code?: string;
        asset_issuer?: string;
        balance: string;
      }>;
    };

    const subentryCount = typeof account.subentry_count === "number" ? account.subentry_count : 0;
    const minReserveAfterTrustline = (2 + subentryCount + 1) * 0.5;
    const balances = account.balances ?? [];
    const native = balances.find((b) => b.asset_type === "native");
    const xlmBalance = native?.balance ?? "0";
    const assetEntry = balances.find(
      (b) => b.asset_code === assetCode && b.asset_issuer === assetIssuer
    );

    return {
      accountExists: true,
      xlmBalance,
      subentryCount,
      minimumReserveXlm: ((2 + subentryCount) * 0.5).toFixed(2),
      hasEnoughXlmForTrustline: Number(xlmBalance) >= minReserveAfterTrustline + 0.05,
      hasTrustline: Boolean(assetEntry),
      assetBalance: assetEntry?.balance ?? "0",
      explorerUrl,
    };
  } catch (error) {
    return {
      accountExists: false,
      xlmBalance: "0",
      subentryCount: 0,
      minimumReserveXlm: "1.00",
      hasEnoughXlmForTrustline: false,
      hasTrustline: false,
      assetBalance: "0",
      explorerUrl,
      error: error instanceof Error ? error.message : "Failed to inspect Horizon account.",
    };
  }
}

export class HorizonOperationError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = "HorizonOperationError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export async function buildChangeTrustUnsignedXdr(params: {
  accountAddress: string;
  assetCode: string;
  assetIssuer: string;
}): Promise<{
  unsignedXdr: string;
  txHashPreview: string;
  xlmBalance: string;
}> {
  const { accountAddress, assetCode, assetIssuer } = params;

  const res = await fetch(`${HORIZON_TESTNET_URL}/accounts/${accountAddress}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  if (res.status === 404) {
    throw new HorizonOperationError(
      "ACCOUNT_NOT_FUNDED",
      "Account does not exist on Stellar Testnet yet. Fund it with XLM via Stellar Lab Friendbot first.",
      400
    );
  }

  if (!res.ok) {
    throw new HorizonOperationError(
      "HORIZON_UNAVAILABLE",
      `Failed to load Testnet account from Horizon (HTTP ${res.status}).`,
      502
    );
  }

  const accountJson = (await res.json()) as {
    account_id: string;
    sequence: string;
    subentry_count?: number;
    balances?: Array<{
      asset_type: string;
      asset_code?: string;
      asset_issuer?: string;
      balance: string;
    }>;
  };

  const balances = accountJson.balances ?? [];
  const existing = balances.find(
    (b) => b.asset_code === assetCode && b.asset_issuer === assetIssuer
  );
  if (existing) {
    throw new HorizonOperationError(
      "TRUSTLINE_ALREADY_ENABLED",
      `${assetCode} trustline is already enabled on this account.`,
      409
    );
  }

  const subentryCount =
    typeof accountJson.subentry_count === "number" ? accountJson.subentry_count : 0;
  const xlmBalance = balances.find((b) => b.asset_type === "native")?.balance ?? "0";
  const requiredReserve = (2 + subentryCount + 1) * 0.5 + 0.05;
  if (Number(xlmBalance) < requiredReserve) {
    throw new HorizonOperationError(
      "INSUFFICIENT_XLM_RESERVE",
      `Insufficient XLM for Stellar trustline reserve. Available: ${Number(xlmBalance).toFixed(
        2
      )} XLM; need at least ${requiredReserve.toFixed(2)} XLM.`,
      400
    );
  }

  // Query recent base fee from Horizon ledger stats (fallback to BASE_FEE * 10 = 1000 stroops)
  let fee = String(Number(BASE_FEE) * 10);
  try {
    const feeRes = await fetch(`${HORIZON_TESTNET_URL}/fee_stats`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (feeRes.ok) {
      const feeJson = (await feeRes.json()) as {
        fee_charged?: { mode?: string };
      };
      const modeFee = Number(feeJson.fee_charged?.mode);
      if (Number.isFinite(modeFee) && modeFee >= Number(BASE_FEE)) {
        fee = String(Math.max(modeFee, 1000));
      }
    }
  } catch {
    // Fallback to safe Testnet fee
  }

  const account = new Account(accountJson.account_id, accountJson.sequence);
  const tx = new TransactionBuilder(account, {
    fee,
    networkPassphrase: STELLAR_TESTNET_PASSPHRASE,
  })
    .addOperation(
      Operation.changeTrust({
        asset: new Asset(assetCode, assetIssuer),
      })
    )
    .setTimeout(180)
    .build();

  return {
    unsignedXdr: tx.toXDR(),
    txHashPreview: Buffer.from(tx.hash()).toString("hex"),
    xlmBalance,
  };
}

export async function submitSignedXdrToHorizon(signedXdr: string): Promise<{
  txHash: string;
  ledger: number | null;
  verification: OnChainTxVerification;
}> {
  let txHash: string;
  try {
    txHash = computeTxHashFromXdr(signedXdr);
  } catch {
    throw new HorizonOperationError(
      "MALFORMED_XDR",
      "Signed transaction XDR is malformed or not built for Stellar Testnet.",
      400
    );
  }

  const res = await fetch(`${HORIZON_TESTNET_URL}/transactions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({ tx: signedXdr }).toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    hash?: string;
    successful?: boolean;
    ledger?: number;
    title?: string;
    detail?: string;
    extras?: {
      result_codes?: {
        transaction?: string;
        operations?: string[];
      };
    };
  };

  if (!res.ok) {
    const txCode = payload.extras?.result_codes?.transaction;
    const opCodes = payload.extras?.result_codes?.operations?.join(", ");
    if (txCode === "tx_bad_seq") {
      throw new HorizonOperationError(
        "STALE_SEQUENCE",
        "Transaction sequence number was stale or already consumed. Please retry.",
        409
      );
    }
    if (opCodes?.includes("op_low_reserve") || txCode === "tx_insufficient_balance") {
      throw new HorizonOperationError(
        "INSUFFICIENT_XLM",
        "Account lacks sufficient XLM reserve to add this trustline.",
        400
      );
    }
    if (txCode === "tx_bad_auth") {
      throw new HorizonOperationError(
        "BAD_SIGNATURE",
        "Transaction signature did not match the source Stellar account.",
        400
      );
    }
    throw new HorizonOperationError(
      "HORIZON_SUBMIT_FAILED",
      payload.detail ||
        payload.title ||
        `Horizon rejected transaction (${txCode || `HTTP ${res.status}`}).`,
      400
    );
  }

  let verification = await verifyTransactionOnChain(payload.hash || txHash);
  if (!verification.verified) {
    await new Promise((r) => setTimeout(r, 1500));
    verification = await verifyTransactionOnChain(payload.hash || txHash);
  }

  if (!verification.verified) {
    throw new HorizonOperationError(
      "VERIFICATION_PENDING",
      verification.error || "Transaction submitted but not yet confirmed on Horizon.",
      502
    );
  }

  return {
    txHash: payload.hash || txHash,
    ledger: verification.ledger,
    verification,
  };
}
