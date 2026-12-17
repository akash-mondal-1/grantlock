import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import { computeTxHashFromXdr } from "@/lib/stellar/horizon";
import { prepareChangeMilestoneStatus } from "@/lib/trustless-work/escrow-service";
import { stellarPublicKeySchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const milestoneStatusReqSchema = z.object({
  projectId: z.string().uuid(),
  milestoneId: z.string().uuid(),
  serviceProviderWallet: stellarPublicKeySchema,
  newStatus: z.string().trim().min(1).max(60).default("Completed"),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthenticatedContext();
    assertOrgRole(ctx.membership, ["owner", "provider"], "submitting on-chain milestone status");

    const body = milestoneStatusReqSchema.parse(await req.json());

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

    if (body.serviceProviderWallet !== project.provider_wallet) {
      return jsonError(
        "ROLE_MISMATCH",
        `Connected wallet must match the configured serviceProvider (${project.provider_wallet}).`,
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

    if (!milestone.evidence_hash) {
      return jsonError(
        "NO_EVIDENCE",
        "Upload private delivery evidence first so its SHA-256 hash can be anchored on-chain.",
        400
      );
    }

    const milestoneIndex = String(Math.max(0, Number(milestone.sequence) - 1));
    const safeEvidenceRef = `sha256:${milestone.evidence_hash}`;

    const { unsignedTransaction } = await prepareChangeMilestoneStatus({
      contractId: project.escrow_contract_id,
      milestoneIndex,
      newStatus: body.newStatus,
      newEvidence: safeEvidenceRef,
      serviceProvider: body.serviceProviderWallet,
    });
    const preparedTxHash = computeTxHashFromXdr(unsignedTransaction);

    await ctx.supabase.from("audit_events").insert({
      project_id: body.projectId,
      milestone_id: body.milestoneId,
      actor_id: ctx.user.id,
      actor_wallet: body.serviceProviderWallet,
      event_type: "tx_intent_prepared",
      tx_hash: preparedTxHash,
      is_public: false,
      details: {
        action_type: "change_milestone_status",
        signer_wallet: body.serviceProviderWallet,
        contract_id: project.escrow_contract_id,
        milestone_index: Number(milestoneIndex),
      },
    });

    return jsonOk({
      unsignedTransaction,
      milestoneIndex,
      evidenceRef: safeEvidenceRef,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
