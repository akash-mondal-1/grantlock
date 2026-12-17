import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import {
  HorizonOperationError,
  explorerContractUrl,
  explorerTxUrl,
  inspectSorobanInvokeXdr,
} from "@/lib/stellar/horizon";
import { submitSignedEscrowTransaction } from "@/lib/trustless-work/escrow-service";
import {
  isValidSorobanContractId,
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

    // Parse and validate XDR operation + inner transaction intent before calling Trustless Work
    let xdrInfo;
    try {
      xdrInfo = inspectSorobanInvokeXdr(body.signedXdr);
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

    if (!xdrInfo.hasSignatures) {
      return jsonError(
        "UNSIGNED_XDR",
        "Transaction XDR must be signed by a Stellar wallet before submission.",
        400
      );
    }

    if (xdrInfo.opType !== "invokeHostFunction") {
      return jsonError(
        "INTENT_MISMATCH",
        `Expected Soroban invokeHostFunction operation, received '${xdrInfo.opType}'.`,
        400
      );
    }

    if (xdrInfo.sourceAccount !== body.signerWallet) {
      return jsonError(
        "ROLE_MISMATCH",
        `Signed transaction source (${xdrInfo.sourceAccount}) does not match declared signer (${body.signerWallet}).`,
        403
      );
    }

    // Verify signed XDR matches a server-prepared tx_intent_prepared for this project/action/signer
    const { data: preparedIntent } = await ctx.supabase
      .from("audit_events")
      .select("id, milestone_id, details, created_at")
      .eq("project_id", body.projectId)
      .eq("event_type", "tx_intent_prepared")
      .eq("tx_hash", xdrInfo.innerTxHash)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!preparedIntent) {
      return jsonError(
        "INTENT_MISMATCH",
        "Signed XDR does not match any server-prepared Trustless Work transaction for this project.",
        403
      );
    }

    const intentDetails = (preparedIntent.details ?? {}) as {
      action_type?: string;
      signer_wallet?: string;
      contract_id?: string | null;
      amount?: number;
    };

    if (
      intentDetails.action_type !== body.actionType ||
      intentDetails.signer_wallet !== body.signerWallet ||
      (preparedIntent.milestone_id ?? null) !== (body.milestoneId ?? null)
    ) {
      return jsonError(
        "INTENT_MISMATCH",
        "Signed XDR parameters do not match the server-authorized action, milestone, or signer.",
        403
      );
    }

    // Duplicate guard BEFORE upstream submission
    const { data: existingTx } = await ctx.supabase
      .from("transaction_records")
      .select("id")
      .or(`tx_hash.eq.${xdrInfo.outerTxHash},tx_hash.eq.${xdrInfo.innerTxHash}`)
      .maybeSingle();

    if (existingTx) {
      return jsonError(
        "DUPLICATE_SUBMISSION",
        "This signed transaction hash has already been recorded.",
        409
      );
    }

    if (body.actionType === "deploy_escrow" && project.escrow_contract_id) {
      return jsonError(
        "ALREADY_DEPLOYED",
        "Project already has a deployed escrow contract.",
        409
      );
    }

    if (body.actionType !== "deploy_escrow" && !project.escrow_contract_id) {
      return jsonError(
        "NOT_DEPLOYED",
        "Escrow contract must be deployed before executing this action.",
        400
      );
    }

    let authoritativeAmount: number | null =
      typeof intentDetails.amount === "number" ? intentDetails.amount : null;
    let milestoneIndex: number | null = null;

    if (
      body.actionType === "change_milestone_status" ||
      body.actionType === "approve_milestone" ||
      body.actionType === "release_milestone_funds"
    ) {
      if (!body.milestoneId) {
        return jsonError(
          "VALIDATION_ERROR",
          "milestoneId is required for milestone transactions.",
          400
        );
      }

      const expectedRoleWallet =
        body.actionType === "change_milestone_status"
          ? project.provider_wallet
          : body.actionType === "approve_milestone"
            ? project.approver_wallet
            : project.release_signer_wallet;

      if (
        body.signerWallet !== expectedRoleWallet ||
        xdrInfo.sourceAccount !== expectedRoleWallet
      ) {
        return jsonError(
          "ROLE_MISMATCH",
          `Transaction signer must match the configured escrow role (${expectedRoleWallet}).`,
          403
        );
      }

      const { data: ms } = await ctx.supabase
        .from("milestones")
        .select("*")
        .eq("id", body.milestoneId)
        .eq("project_id", body.projectId)
        .single();

      if (!ms) {
        return jsonError("NOT_FOUND", "Milestone not found for this project.", 404);
      }

      if (body.actionType === "release_milestone_funds") {
        if (ms.status === "released") {
          return jsonError(
            "DUPLICATE_RELEASE",
            "Milestone funds have already been released.",
            409
          );
        }
        if (ms.status !== "approved") {
          return jsonError(
            "NOT_ELIGIBLE",
            "Milestone must be approved before release.",
            400
          );
        }
        authoritativeAmount = Number(ms.amount);
      }

      milestoneIndex = Math.max(0, Number(ms.sequence) - 1);
    }

    // Submit to Trustless Work & independently verify on Stellar Testnet Horizon/Soroban
    const result = await submitSignedEscrowTransaction(body.signedXdr);
    const { txHash, sendResponse, verification } = result;

    const rawContractId = sendResponse.contractId || project.escrow_contract_id || null;
    const contractId =
      rawContractId && isValidSorobanContractId(rawContractId) ? rawContractId : null;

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
        signer_wallet: xdrInfo.sourceAccount,
        action_type: body.actionType,
        tx_hash: txHash,
        contract_id: contractId,
        milestone_index: milestoneIndex,
        amount: authoritativeAmount !== null ? authoritativeAmount.toFixed(7) : null,
        asset_code: project.asset_code,
        network: "testnet",
        verification_status: verificationStatus,
        ledger_number: verification.ledger,
        verified_at: verification.verified ? new Date().toISOString() : null,
        chain_payload: {
          source: verification.source,
          contractId,
          opType: xdrInfo.opType,
          invokedContractId: xdrInfo.contractId,
          functionName: xdrInfo.functionName,
          message: sendResponse.message,
        },
      })
      .select("*")
      .single();

    if (txErr) throw new Error(txErr.message);

    // Promote domain state after confirmed Trustless Work submission & on-chain verification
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
        actor_wallet: xdrInfo.sourceAccount,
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
        const nextFunded =
          Number(project.funded_amount || 0) + Number(authoritativeAmount || 0);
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
        actor_wallet: xdrInfo.sourceAccount,
        event_type: verification.verified ? "funding_confirmed" : "funding_submitted",
        tx_hash: txHash,
        is_public: Boolean(project.is_public),
        details: {
          amount: authoritativeAmount ?? null,
          asset_code: project.asset_code,
          verified_on_chain: verification.verified,
        },
      });
    } else if (body.actionType === "change_milestone_status" && body.milestoneId) {
      await ctx.supabase.from("audit_events").insert({
        project_id: body.projectId,
        milestone_id: body.milestoneId,
        actor_id: ctx.user.id,
        actor_wallet: xdrInfo.sourceAccount,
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
        actor_wallet: xdrInfo.sourceAccount,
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
        actor_wallet: xdrInfo.sourceAccount,
        event_type: verification.verified ? "release_confirmed" : "release_submitted",
        tx_hash: txHash,
        is_public: Boolean(project.is_public),
        details: {
          amount: authoritativeAmount ?? null,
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
