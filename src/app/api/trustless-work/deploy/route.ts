import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import { computeTxHashFromXdr } from "@/lib/stellar/horizon";
import { prepareDeployMultiReleaseEscrow } from "@/lib/trustless-work/escrow-service";
import { stellarPublicKeySchema } from "@/lib/validation/schemas";
import type { Milestone } from "@/types/grantlock";

export const runtime = "nodejs";

const deployRequestSchema = z.object({
  projectId: z.string().uuid("Invalid project ID."),
  signerWallet: stellarPublicKeySchema,
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthenticatedContext();
    assertOrgRole(ctx.membership, ["owner"], "deploying project escrow");

    const { projectId, signerWallet } = deployRequestSchema.parse(await req.json());

    const { data: project } = await ctx.supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .eq("organisation_id", ctx.organisation.id)
      .single();

    if (!project) {
      return jsonError("NOT_FOUND", "Project not found.", 404);
    }

    if (project.escrow_contract_id) {
      return jsonError(
        "ALREADY_DEPLOYED",
        `Project already has verified escrow contract ${project.escrow_contract_id}.`,
        409
      );
    }

    const { data: milestones } = await ctx.supabase
      .from("milestones")
      .select("*")
      .eq("project_id", projectId)
      .order("sequence", { ascending: true });

    const milestoneList = (milestones as Milestone[] | null) ?? [];
    if (milestoneList.length === 0) {
      return jsonError("NO_MILESTONES", "Project must have at least one milestone.", 400);
    }

    const payload = {
      signer: signerWallet,
      engagementId: project.engagement_id,
      title: project.name,
      description: project.description,
      roles: {
        approver: project.approver_wallet,
        serviceProvider: project.provider_wallet,
        platformAddress: project.platform_wallet,
        releaseSigner: project.release_signer_wallet,
        disputeResolver: project.dispute_resolver_wallet,
      },
      platformFee: Number(project.platform_fee),
      milestones: milestoneList.map((m) => ({
        description: `${m.title}: ${m.description}`.slice(0, 500),
        amount: Number(m.amount),
        receiver: m.receiver_wallet || project.provider_wallet,
      })),
      trustline: {
        symbol: project.asset_code,
        address: project.asset_issuer,
      },
    };

    const { unsignedTransaction } = await prepareDeployMultiReleaseEscrow(payload);
    const preparedTxHash = computeTxHashFromXdr(unsignedTransaction);

    await ctx.supabase.from("audit_events").insert([
      {
        project_id: projectId,
        actor_id: ctx.user.id,
        actor_wallet: signerWallet,
        event_type: "escrow_deployment_requested",
        is_public: false,
        details: {
          engagement_id: project.engagement_id,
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
          action_type: "deploy_escrow",
          signer_wallet: signerWallet,
          contract_id: null,
          amount: Number(project.goal_amount),
        },
      },
    ]);

    return jsonOk({ unsignedTransaction, engagementId: project.engagement_id });
  } catch (error) {
    return handleApiError(error);
  }
}
