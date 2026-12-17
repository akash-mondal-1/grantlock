import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  HorizonOperationError,
  checkAccountTrustline,
  computeTxHashFromXdr,
  explorerTxUrl,
  extractTxSourceAccount,
  submitSignedXdrToHorizon,
} from "@/lib/stellar/horizon";
import {
  SUPPORTED_TESTNET_ASSETS,
  stellarPublicKeySchema,
} from "@/lib/validation/schemas";

export const runtime = "nodejs";

const submitSchema = z.object({
  signedXdr: z.string().trim().min(20, "Signed transaction XDR is required."),
  expectedAddress: stellarPublicKeySchema,
  assetCode: z.enum(["USDC", "EURC"]).default("USDC"),
});

// Prevent duplicate concurrent or rapid-replay ChangeTrust submissions for the same txHash
const recentSubmittedHashes = new Map<string, number>();
const DEDUP_TTL_MS = 120_000;

function cleanupDedupMap(now: number) {
  for (const [hash, ts] of recentSubmittedHashes.entries()) {
    if (now - ts > DEDUP_TTL_MS) {
      recentSubmittedHashes.delete(hash);
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const { signedXdr, expectedAddress, assetCode } = submitSchema.parse(await req.json());

    let txHash: string;
    let txMeta: { sourceAccount: string; hasSignatures: boolean };
    try {
      txHash = computeTxHashFromXdr(signedXdr);
      txMeta = extractTxSourceAccount(signedXdr);
    } catch {
      return jsonError(
        "MALFORMED_XDR",
        "Signed Stellar transaction XDR is malformed or invalid for Testnet.",
        400
      );
    }

    if (!txMeta.hasSignatures) {
      return jsonError(
        "UNSIGNED_XDR",
        "Transaction must be signed in your wallet before submission.",
        400
      );
    }

    if (txMeta.sourceAccount !== expectedAddress) {
      return jsonError(
        "SIGNER_MISMATCH",
        `Signed transaction source (${txMeta.sourceAccount}) does not match expected wallet (${expectedAddress}).`,
        403
      );
    }

    const now = Date.now();
    cleanupDedupMap(now);
    if (recentSubmittedHashes.has(txHash)) {
      return jsonError(
        "DUPLICATE_SUBMISSION",
        "This ChangeTrust transaction has already been submitted.",
        409
      );
    }
    recentSubmittedHashes.set(txHash, now);

    try {
      const submitted = await submitSignedXdrToHorizon(signedXdr);
      const asset = SUPPORTED_TESTNET_ASSETS[assetCode];
      const trustlineStatus = await checkAccountTrustline(
        expectedAddress,
        asset.code,
        asset.issuer
      );

      return jsonOk({
        txHash: submitted.txHash,
        ledger: submitted.ledger,
        explorerUrl: explorerTxUrl(submitted.txHash),
        verification: submitted.verification,
        trustlineStatus,
      });
    } catch (err) {
      // Allow retry if Horizon rejected before acceptance (unless stale/duplicate)
      if (err instanceof HorizonOperationError && err.code !== "VERIFICATION_PENDING") {
        recentSubmittedHashes.delete(txHash);
      }
      throw err;
    }
  } catch (error) {
    if (error instanceof HorizonOperationError) {
      return jsonError(error.code, error.message, error.statusCode);
    }
    return handleApiError(error);
  }
}
