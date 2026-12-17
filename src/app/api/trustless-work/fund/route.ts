import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import { computeTxHashFromXdr } from "@/lib/stellar/horizon";
import { prepareFundMultiReleaseEscrow } from "@/lib/trustless-work/escrow-service";
import { positiveAmountSchema, stellarPublicKeySchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const fundRequestSchema = z.object({
  projectId: z.string().uuid(),
  signerWallet: stellarPublicKeySchema,
  amount: positiveAmountSchema,
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthenticatedContext();
    assertOrgRole(ctx.membership, ["owner", "reviewer"], "funding escrow");

    const { projectId, signerWallet, amount } = fundRequestSchema.parse(await req.json());

    const { data: project } = await ctx.supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .eq("organisation_id", ctx.organisation.id)
      .single();

    if (!project) {
      return jsonError("NOT_FOUND", "Project not found.", 404);
    }

    if (!project.escrow_contract_id) {
      return jsonError(
        "NOT_DEPLOYED",
        "Deploy and verify the escrow contract on Stellar Testnet before funding.",
        400
      );
    }

    const { unsignedTransaction } = await prepareFundMultiReleaseEscrow({
      contractId: project.escrow_contract_id,
      signer: signerWallet,
      amount,
    });
    const preparedTxHash = computeTxHashFromXdr(unsignedTransaction);

    await ctx.supabase.from("audit_events").insert([
      {
        project_id: projectId,
        actor_id: ctx.user.id,
        actor_wallet: signerWallet,
        event_type: "funding_requested",
        is_public: false,
        details: {
          contract_id: project.escrow_contract_id,
          amount,
          asset_code: project.asset_code,
        },
      },
      {
        project_id: projectId,
        actor_id: ctx.user.id,
        actor_wallet: signerWallet,
        event_type: "tx_intent_prepared",
        tx_hash: preparedTxHash,
        is_public: false,
        details: {
          action_type: "fund_escrow",
          signer_wallet: signerWallet,
          contract_id: project.escrow_contract_id,
          amount,
        },
      },
    ]);

    return jsonOk({ unsignedTransaction, contractId: project.escrow_contract_id });
  } catch (error) {
    return handleApiError(error);
  }
}
