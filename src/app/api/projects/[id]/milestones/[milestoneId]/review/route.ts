import { NextRequest } from "next/server";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import { milestoneReviewSchema, uuidSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string; milestoneId: string }> }
) {
  try {
    const { id: rawProjectId, milestoneId: rawMilestoneId } = await context.params;
    const projectId = uuidSchema.parse(rawProjectId);
    const milestoneId = uuidSchema.parse(rawMilestoneId);
    const ctx = await requireAuthenticatedContext();
    assertOrgRole(ctx.membership, ["owner", "reviewer"], "reviewing milestone evidence");

    const input = milestoneReviewSchema.parse(await req.json());

    const { data: project } = await ctx.supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .eq("organisation_id", ctx.organisation.id)
      .single();

    if (!project) {
      return jsonError("NOT_FOUND", "Project not found.", 404);
    }

    const { data: milestone } = await ctx.supabase
      .from("milestones")
      .select("*")
      .eq("id", milestoneId)
      .eq("project_id", projectId)
      .single();

    if (!milestone) {
      return jsonError("NOT_FOUND", "Milestone not found.", 404);
    }

    if (milestone.status === "released") {
      return jsonError("MILESTONE_LOCKED", "Released milestones cannot be reviewed again.", 409);
    }

    if (!milestone.evidence_hash) {
      return jsonError(
        "NO_EVIDENCE",
        "Delivery evidence must be uploaded before an NGO reviewer can approve or reject.",
        400
      );
    }

    const nowIso = new Date().toISOString();
    const updateFields =
      input.decision === "approved"
        ? {
            status: "approved",
            rejection_reason: null,
            public_update: input.public_update || milestone.public_update || "",
            reviewed_by: ctx.user.id,
            reviewed_at: nowIso,
            approved_at: nowIso,
          }
        : {
            status: "rejected",
            rejection_reason: input.reason,
            public_update: input.public_update || milestone.public_update || "",
            reviewed_by: ctx.user.id,
            reviewed_at: nowIso,
            approved_at: null,
          };

    const { data: updatedMilestone, error: msErr } = await ctx.supabase
      .from("milestones")
      .update(updateFields)
      .eq("id", milestoneId)
      .select("*")
      .single();

    if (msErr || !updatedMilestone) {
      throw new Error(msErr?.message || "Failed to update milestone review status.");
    }

    // Sync latest evidence item review state
    await ctx.supabase
      .from("evidence")
      .update({
        review_status: input.decision,
        reviewer_id: ctx.user.id,
        review_reason: input.decision === "rejected" ? input.reason : null,
        reviewed_at: nowIso,
      })
      .eq("milestone_id", milestoneId)
      .eq("review_status", "pending");

    await ctx.supabase.from("audit_events").insert({
      project_id: projectId,
      milestone_id: milestoneId,
      actor_id: ctx.user.id,
      event_type: input.decision === "approved" ? "milestone_approved" : "milestone_rejected",
      is_public: Boolean(project.is_public) && input.decision === "approved",
      details: {
        milestone_sequence: milestone.sequence,
        decision: input.decision,
        ...(input.decision === "rejected" ? { reason_recorded: true } : {}),
      },
    });

    return jsonOk({ milestone: updatedMilestone });
  } catch (error) {
    return handleApiError(error);
  }
}
