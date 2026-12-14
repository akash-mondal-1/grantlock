import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import { explorerContractUrl, explorerTxUrl } from "@/lib/stellar/horizon";
import { submitSignedEscrowTransaction } from "@/lib/trustless-work/escrow-service";
import {
  positiveAmountSchema,
  stellarPublicKeySchema,
} from "@/lib/validation/schemas";

export const runtime = "nodejs";

const submitReqSchema = z.object({
  projectId: z.string().uuid(),
  milestoneId: z.string().uuid().optional().nullable(),
  actionType: z.enum([
    "deploy_escrow",
    "fund_escrow",
    "change_milestone_status",
    "approve_milestone",
    "release_milestone_funds",
  ]),
  signerWallet: stellarPublicKeySchema,
  signedXdr: z.string().trim().min(20),
  amount: positiveAmountSchema.optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthenticatedContext();
    const body = submitReqSchema.parse(await req.json());

    if (body.actionType === "change_milestone_status") {
      assertOrgRole(ctx.membership, ["owner", "provider"], "submitting milestone status");
    } else if (
      body.actionType === "approve_milestone" ||
      body.actionType === "release_milestone_funds" ||
      body.actionType === "fund_escrow"
    ) {
      assertOrgRole(ctx.membership, ["owner", "reviewer"], `submitting ${body.actionType}`);
    } else {
      assertOrgRole(ctx.membership, ["owner"], "deploying escrow");
    }

    const { data: project } = await ctx.supabase
      .from("projects")
      .select("*")
      .eq("id", body.projectId)
      .eq("organisation_id", ctx.organisation.id)
      .single();

    if (!project) {
      return jsonError("NOT_FOUND", "Project not found.", 404);
    }

    // Submit to Trustless Work & compute deterministic Stellar txHash + verify on-chain
    const result = await submitSignedEscrowTransaction(body.signedXdr);
    const { txHash, sendResponse, verification } = result;

    // Duplicate guard
    const { data: existingTx } = await ctx.supabase
      .from("transaction_records")
      .select("id")
      .eq("tx_hash", txHash)
      .maybeSingle();

    if (existingTx) {
      return jsonError(
        "DUPLICATE_SUBMISSION",
        "This signed transaction hash has already been recorded.",
        409
      );
    }

    const contractId = sendResponse.contractId || project.escrow_contract_id || null;
    let milestoneIndex: number | null = null;
    if (body.milestoneId) {
      const { data: ms } = await ctx.supabase
        .from("milestones")
        .select("sequence")
        .eq("id", body.milestoneId)
        .eq("project_id", body.projectId)
        .single();
      if (ms) milestoneIndex = Math.max(0, Number(ms.sequence) - 1);
    }

    const verificationStatus = verification.verified
      ? "verified"
      : verification.error?.includes("failed")
        ? "failed"
        : "submitted";

    const { data: txRecord, error: txErr } = await ctx.supabase
      .from("transaction_records")
      .insert({
        project_id: body.projectId,
        milestone_id: body.milestoneId ?? null,
        initiated_by: ctx.user.id,
        signer_wallet: body.signerWallet,
        action_type: body.actionType,
        tx_hash: txHash,
        contract_id: contractId,
        milestone_index: milestoneIndex,
        amount: body.amount ? body.amount.toFixed(7) : null,
        asset_code: project.asset_code,
        network: "testnet",
        verification_status: verificationStatus,
        ledger_number: verification.ledger,
        verified_at: verification.verified ? new Date().toISOString() : null,
        chain_payload: {
          source: verification.source,
          contractId,
          message: sendResponse.message,
        },
      })
      .select("*")
      .single();

    if (txErr) throw new Error(txErr.message);

    // Only promote domain state after confirmed Trustless Work submission AND/OR on-chain verification
    if (body.actionType === "deploy_escrow" && contractId) {
      await ctx.supabase
        .from("projects")
        .update({
          escrow_contract_id: contractId,
          deploy_tx_hash: txHash,
          status: verification.verified ? "deployed" : project.status,
        })
        .eq("id", body.projectId);

      await ctx.supabase.from("audit_events").insert({
        project_id: body.projectId,
        actor_id: ctx.user.id,
        actor_wallet: body.signerWallet,
        event_type: verification.verified
          ? "escrow_deployed_verified"
          : "escrow_deployment_submitted",
        tx_hash: txHash,
        is_public: Boolean(project.is_public),
        details: {
          contract_id: contractId,
          ledger: verification.ledger,
          verified_on_chain: verification.verified,
        },
      });
    } else if (body.actionType === "fund_escrow") {
      if (verification.verified) {
        const nextFunded = Number(project.funded_amount || 0) + Number(body.amount || 0);
        await ctx.supabase
          .from("projects")
          .update({
            funded_amount: nextFunded.toFixed(7),
            fund_tx_hash: txHash,
            status: "active",
          })
          .eq("id", body.projectId);
      }

      await ctx.supabase.from("audit_events").insert({
        project_id: body.projectId,
        actor_id: ctx.user.id,
        actor_wallet: body.signerWallet,
        event_type: verification.verified ? "funding_confirmed" : "funding_submitted",
        tx_hash: txHash,
        is_public: Boolean(project.is_public),
        details: {
          amount: body.amount ?? null,
          asset_code: project.asset_code,
          verified_on_chain: verification.verified,
        },
      });
    } else if (body.actionType === "change_milestone_status" && body.milestoneId) {
      await ctx.supabase.from("audit_events").insert({
        project_id: body.projectId,
        milestone_id: body.milestoneId,
        actor_id: ctx.user.id,
        actor_wallet: body.signerWallet,
        event_type: "milestone_onchain_submitted",
        tx_hash: txHash,
        is_public: Boolean(project.is_public),
        details: { verified_on_chain: verification.verified },
      });
    } else if (body.actionType === "approve_milestone" && body.milestoneId) {
      if (verification.verified) {
        await ctx.supabase
          .from("milestones")
          .update({
            status: "approved",
            approved_at: new Date().toISOString(),
            reviewed_by: ctx.user.id,
            reviewed_at: new Date().toISOString(),
          })
          .eq("id", body.milestoneId);
      }

      await ctx.supabase.from("audit_events").insert({
        project_id: body.projectId,
        milestone_id: body.milestoneId,
        actor_id: ctx.user.id,
        actor_wallet: body.signerWallet,
        event_type: verification.verified
          ? "milestone_onchain_approved"
          : "milestone_approval_submitted",
        tx_hash: txHash,
        is_public: Boolean(project.is_public),
        details: { verified_on_chain: verification.verified },
      });
    } else if (body.actionType === "release_milestone_funds" && body.milestoneId) {
      // STRICT RULE: Only mark milestone as released AFTER verified on-chain confirmation!
      if (verification.verified) {
        await ctx.supabase
          .from("milestones")
          .update({
            status: "released",
            transaction_hash: txHash,
            released_at: new Date().toISOString(),
          })
          .eq("id", body.milestoneId);

        // Check if all milestones in project are now released
        const { data: allMs } = await ctx.supabase
          .from("milestones")
          .select("status")
          .eq("project_id", body.projectId);
        if (allMs && allMs.length > 0 && allMs.every((m) => m.status === "released")) {
          await ctx.supabase
            .from("projects")
            .update({ status: "completed" })
            .eq("id", body.projectId);
        }
      }

      await ctx.supabase.from("audit_events").insert({
        project_id: body.projectId,
        milestone_id: body.milestoneId,
        actor_id: ctx.user.id,
        actor_wallet: body.signerWallet,
        event_type: verification.verified ? "release_confirmed" : "release_submitted",
        tx_hash: txHash,
        is_public: Boolean(project.is_public),
        details: {
          amount: body.amount ?? null,
          asset_code: project.asset_code,
          ledger: verification.ledger,
          verified_on_chain: verification.verified,
        },
      });
    }

    return jsonOk({
      txHash,
      contractId,
      explorerTxUrl: explorerTxUrl(txHash),
      explorerContractUrl: contractId ? explorerContractUrl(contractId) : null,
      verification,
      transactionRecord: txRecord,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
