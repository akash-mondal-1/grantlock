import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import { computeTxHashFromXdr } from "@/lib/stellar/horizon";
import { prepareReleaseMilestoneFunds } from "@/lib/trustless-work/escrow-service";
import { stellarPublicKeySchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const releaseReqSchema = z.object({
  projectId: z.string().uuid(),
  milestoneId: z.string().uuid(),
  releaseSignerWallet: stellarPublicKeySchema,
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthenticatedContext();
    assertOrgRole(ctx.membership, ["owner", "reviewer"], "releasing milestone escrow funds");

    const body = releaseReqSchema.parse(await req.json());

    const { data: project } = await ctx.supabase
      .from("projects")
      .select("*")
      .eq("id", body.projectId)
      .eq("organisation_id", ctx.organisation.id)
      .single();

    if (!project) {
      return jsonError("NOT_FOUND", "Project not found.", 404);
    }

    if (!project.escrow_contract_id) {
      return jsonError("NOT_DEPLOYED", "Escrow contract is not deployed yet.", 400);
    }

    if (body.releaseSignerWallet !== project.release_signer_wallet) {
      return jsonError(
        "ROLE_MISMATCH",
        `Connected wallet must match the configured releaseSigner (${project.release_signer_wallet}).`,
        403
      );
    }

    const { data: milestone } = await ctx.supabase
      .from("milestones")
      .select("*")
      .eq("id", body.milestoneId)
      .eq("project_id", body.projectId)
      .single();

    if (!milestone) {
      return jsonError("NOT_FOUND", "Milestone not found.", 404);
    }

    if (milestone.status === "released") {
      return jsonError(
        "DUPLICATE_RELEASE",
        "Milestone funds have already been released and verified.",
        409
      );
    }

    if (milestone.status !== "approved") {
      return jsonError(
        "NOT_ELIGIBLE",
        "Milestone must be reviewed and approved before releasing funds.",
        400
      );
    }

    const milestoneIndex = String(Math.max(0, Number(milestone.sequence) - 1));
    const { unsignedTransaction } = await prepareReleaseMilestoneFunds({
      contractId: project.escrow_contract_id,
      releaseSigner: body.releaseSignerWallet,
      milestoneIndex,
    });
    const preparedTxHash = computeTxHashFromXdr(unsignedTransaction);

    await ctx.supabase.from("audit_events").insert([
      {
        project_id: body.projectId,
        milestone_id: body.milestoneId,
        actor_id: ctx.user.id,
        actor_wallet: body.releaseSignerWallet,
        event_type: "release_requested",
        is_public: false,
        details: {
          milestone_sequence: milestone.sequence,
          amount: Number(milestone.amount),
          asset_code: project.asset_code,
        },
      },
      {
        project_id: body.projectId,
        milestone_id: body.milestoneId,
        actor_id: ctx.user.id,
        actor_wallet: body.releaseSignerWallet,
        event_type: "tx_intent_prepared",
        tx_hash: preparedTxHash,
        is_public: false,
        details: {
          action_type: "release_milestone_funds",
          signer_wallet: body.releaseSignerWallet,
          contract_id: project.escrow_contract_id,
          milestone_index: Number(milestoneIndex),
          amount: Number(milestone.amount),
        },
      },
    ]);

    return jsonOk({ unsignedTransaction, milestoneIndex });
  } catch (error) {
    return handleApiError(error);
  }
}
