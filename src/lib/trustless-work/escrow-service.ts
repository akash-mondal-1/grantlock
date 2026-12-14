import {
  computeTxHashFromXdr,
  verifyTransactionOnChain,
  type OnChainTxVerification,
} from "@/lib/stellar/horizon";
import { TrustlessWorkClient } from "./client";
import { TrustlessWorkError } from "./errors";
import {
  approveMilestoneSchema,
  changeMilestoneStatusSchema,
  deployMultiReleaseSchema,
  fundEscrowSchema,
  releaseMilestoneSchema,
  sendTransactionSchema,
} from "./schemas";
import type {
  ApproveMilestonePayload,
  ChangeMilestoneStatusPayload,
  DeployMultiReleaseEscrowPayload,
  FundEscrowPayload,
  IndexedEscrowState,
  ReleaseMilestoneFundsPayload,
  SendTransactionResponse,
} from "./types";

function getClient(): TrustlessWorkClient {
  return new TrustlessWorkClient();
}

export async function prepareDeployMultiReleaseEscrow(
  input: DeployMultiReleaseEscrowPayload
): Promise<{ unsignedTransaction: string }> {
  const payload = deployMultiReleaseSchema.parse(input);
  const client = getClient();
  const res = await client.deployMultiRelease(payload);
  if (res.status !== "SUCCESS" || !res.unsignedTransaction) {
    throw new TrustlessWorkError(
      "INVALID_RESPONSE",
      res.message || "Trustless Work did not return an unsigned deployment XDR.",
      502
    );
  }
  return { unsignedTransaction: res.unsignedTransaction };
}

export async function prepareFundMultiReleaseEscrow(
  input: FundEscrowPayload
): Promise<{ unsignedTransaction: string }> {
  const payload = fundEscrowSchema.parse(input);
  const client = getClient();
  const res = await client.fundMultiReleaseEscrow(payload);
  if (res.status !== "SUCCESS" || !res.unsignedTransaction) {
    throw new TrustlessWorkError(
      "INVALID_RESPONSE",
      res.message || "Trustless Work did not return an unsigned funding XDR.",
      502
    );
  }
  return { unsignedTransaction: res.unsignedTransaction };
}

export async function prepareChangeMilestoneStatus(
  input: ChangeMilestoneStatusPayload
): Promise<{ unsignedTransaction: string }> {
  const payload = changeMilestoneStatusSchema.parse(input);
  const client = getClient();
  const res = await client.changeMilestoneStatus(payload);
  if (res.status !== "SUCCESS" || !res.unsignedTransaction) {
    throw new TrustlessWorkError(
      "INVALID_RESPONSE",
      res.message || "Trustless Work did not return an unsigned milestone status XDR.",
      502
    );
  }
  return { unsignedTransaction: res.unsignedTransaction };
}

export async function prepareApproveMilestone(
  input: ApproveMilestonePayload
): Promise<{ unsignedTransaction: string }> {
  const payload = approveMilestoneSchema.parse(input);
  const client = getClient();
  const res = await client.approveMilestone(payload);
  if (res.status !== "SUCCESS" || !res.unsignedTransaction) {
    throw new TrustlessWorkError(
      "INVALID_RESPONSE",
      res.message || "Trustless Work did not return an unsigned approval XDR.",
      502
    );
  }
  return { unsignedTransaction: res.unsignedTransaction };
}

export async function prepareReleaseMilestoneFunds(
  input: ReleaseMilestoneFundsPayload
): Promise<{ unsignedTransaction: string }> {
  const payload = releaseMilestoneSchema.parse(input);
  const client = getClient();
  const res = await client.releaseMilestoneFunds(payload);
  if (res.status !== "SUCCESS" || !res.unsignedTransaction) {
    throw new TrustlessWorkError(
      "INVALID_RESPONSE",
      res.message || "Trustless Work did not return an unsigned release XDR.",
      502
    );
  }
  return { unsignedTransaction: res.unsignedTransaction };
}

export interface SubmitTransactionResult {
  txHash: string;
  sendResponse: SendTransactionResponse;
  verification: OnChainTxVerification;
}

export async function submitSignedEscrowTransaction(
  signedXdrInput: string
): Promise<SubmitTransactionResult> {
  const { signedXdr } = sendTransactionSchema.parse({ signedXdr: signedXdrInput });

  let txHash: string;
  try {
    txHash = computeTxHashFromXdr(signedXdr);
  } catch {
    throw new TrustlessWorkError(
      "BAD_REQUEST",
      "Malformed Stellar transaction XDR. Could not parse signed transaction.",
      400
    );
  }

  const client = getClient();
  const sendResponse = await client.sendTransaction(signedXdr);
  if (sendResponse.status !== "SUCCESS") {
    throw new TrustlessWorkError(
      "UPSTREAM_ERROR",
      sendResponse.message || "Transaction submission failed at Trustless Work.",
      502
    );
  }

  // Wait briefly for Stellar ledger finality if needed, then verify directly on Horizon / Soroban RPC
  let verification = await verifyTransactionOnChain(txHash);
  if (!verification.verified) {
    await new Promise((r) => setTimeout(r, 2500));
    verification = await verifyTransactionOnChain(txHash);
  }

  // Best-effort sync to Trustless Work indexer
  try {
    await client.updateIndexerFromTxHash(txHash);
  } catch {
    // Non-fatal: Horizon verification is authoritative for transaction confirmation
  }

  return {
    txHash,
    sendResponse,
    verification,
  };
}

export async function fetchEscrowStateFromTrustlessWork(
  contractId: string,
  validateOnChain = true
): Promise<{ escrow: IndexedEscrowState | null; available: boolean; error?: string }> {
  try {
    const client = getClient();
    const list = await client.getEscrowsByContractIds([contractId], validateOnChain);
    return {
      escrow: list[0] ?? null,
      available: true,
    };
  } catch (error) {
    return {
      escrow: null,
      available: false,
      error: error instanceof Error ? error.message : "Unable to query Trustless Work.",
    };
  }
}
