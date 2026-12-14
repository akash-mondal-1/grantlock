import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import { requireAuthenticatedContext } from "@/lib/security/auth-context";
import { explorerTxUrl, verifyTransactionOnChain } from "@/lib/stellar/horizon";

export const runtime = "nodejs";

const confirmSchema = z.object({
  projectId: z.string().uuid(),
  txHash: z.string().regex(/^[a-fA-F0-9]{64}$/, "Invalid transaction hash."),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthenticatedContext();
    const { projectId, txHash } = confirmSchema.parse(await req.json());

    const { data: project } = await ctx.supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .eq("organisation_id", ctx.organisation.id)
      .single();

    if (!project) {
      return jsonError("NOT_FOUND", "Project not found.", 404);
    }

    const { data: txRecord } = await ctx.supabase
      .from("transaction_records")
      .select("*")
      .eq("project_id", projectId)
      .eq("tx_hash", txHash)
      .single();

    if (!txRecord) {
      return jsonError("NOT_FOUND", "Transaction record not found.", 404);
    }

    const verification = await verifyTransactionOnChain(txHash);

    if (verification.verified) {
      const nowIso = new Date().toISOString();
      await ctx.supabase
        .from("transaction_records")
        .update({
          verification_status: "verified",
          ledger_number: verification.ledger,
          verified_at: nowIso,
        })
        .eq("id", txRecord.id);

      if (txRecord.action_type === "deploy_escrow" && project.status === "draft") {
        await ctx.supabase
          .from("projects")
          .update({ status: "deployed" })
          .eq("id", projectId);
      } else if (txRecord.action_type === "fund_escrow" && txRecord.verification_status !== "verified") {
        const nextFunded = Number(project.funded_amount || 0) + Number(txRecord.amount || 0);
        await ctx.supabase
          .from("projects")
          .update({
            funded_amount: nextFunded.toFixed(7),
            fund_tx_hash: txHash,
            status: "active",
          })
          .eq("id", projectId);
      } else if (
        txRecord.action_type === "approve_milestone" &&
        txRecord.milestone_id
      ) {
        await ctx.supabase
          .from("milestones")
          .update({
            status: "approved",
            approved_at: nowIso,
          })
          .eq("id", txRecord.milestone_id);
      } else if (
        txRecord.action_type === "release_milestone_funds" &&
        txRecord.milestone_id
      ) {
        await ctx.supabase
          .from("milestones")
          .update({
            status: "released",
            transaction_hash: txHash,
            released_at: nowIso,
          })
          .eq("id", txRecord.milestone_id);
      }
    }

    return jsonOk({
      txHash,
      verification,
      explorerUrl: explorerTxUrl(txHash),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
