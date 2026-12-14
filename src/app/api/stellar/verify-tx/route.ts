import { NextRequest } from "next/server";
import { verifyTransactionOnChain, explorerTxUrl } from "@/lib/stellar/horizon";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { jsonError, jsonOk } from "@/lib/security/api-response";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const txHash = req.nextUrl.searchParams.get("hash")?.trim() ?? "";
  if (!/^[a-fA-F0-9]{64}$/.test(txHash)) {
    return jsonError("INVALID_HASH", "Provide a 64-character hex Stellar transaction hash.", 400);
  }

  const verification = await verifyTransactionOnChain(txHash);

  // If verified on-chain, opportunistically sync any matching transaction_record
  if (verification.verified) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin
        .from("transaction_records")
        .update({
          verification_status: "verified",
          ledger_number: verification.ledger,
          verified_at: new Date().toISOString(),
        })
        .eq("tx_hash", txHash)
        .eq("verification_status", "submitted");
    }
  }

  return jsonOk({
    ...verification,
    explorerUrl: explorerTxUrl(txHash),
  });
}
