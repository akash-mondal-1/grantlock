import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import { prepareApproveMilestone } from "@/lib/trustless-work/escrow-service";
import { stellarPublicKeySchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const approveReqSchema = z.object({
  projectId: z.string().uuid(),
  milestoneId: z.string().uuid(),
  approverWallet: stellarPublicKeySchema,
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthenticatedContext();
    assertOrgRole(ctx.membership, ["owner", "reviewer"], "approving milestone on-chain");

    const body = approveReqSchema.parse(await req.json());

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

    if (body.approverWallet !== project.approver_wallet) {
      return jsonError(
        "ROLE_MISMATCH",
        `Connected wallet must match the configured approver (${project.approver_wallet}).`,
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
        "Milestone has no submitted delivery evidence.",
        400
      );
    }

    if (milestone.status === "released") {
      return jsonError("ALREADY_RELEASED", "Milestone is already released.", 409);
    }

    const milestoneIndex = String(Math.max(0, Number(milestone.sequence) - 1));
    const { unsignedTransaction } = await prepareApproveMilestone({
      contractId: project.escrow_contract_id,
      milestoneIndex,
      approver: body.approverWallet,
      newEvidence: `sha256:${milestone.evidence_hash}`,
    });

    return jsonOk({ unsignedTransaction, milestoneIndex });
  } catch (error) {
    return handleApiError(error);
  }
}
