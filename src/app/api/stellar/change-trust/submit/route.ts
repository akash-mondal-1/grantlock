import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  HorizonOperationError,
  checkAccountTrustline,
  explorerTxUrl,
  inspectChangeTrustXdr,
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
    const asset = SUPPORTED_TESTNET_ASSETS[assetCode];

    let inspected;
    try {
      inspected = inspectChangeTrustXdr(
        signedXdr,
        expectedAddress,
        asset.code,
        asset.issuer
      );
    } catch (err) {
      if (err instanceof HorizonOperationError) {
        return jsonError(err.code, err.message, err.statusCode);
      }
      return jsonError(
        "MALFORMED_XDR",
        "Signed Stellar transaction XDR is malformed or invalid for Testnet.",
        400
      );
    }

    const txHash = inspected.outerTxHash;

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
