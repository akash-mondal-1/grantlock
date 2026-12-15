import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import { uuidSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const patchProjectSchema = z.object({
  is_public: z.boolean().optional(),
  public_summary: z.string().trim().max(500).optional(),
  status: z.enum(["draft", "paused"]).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const id = uuidSchema.parse(rawId);
    const ctx = await requireAuthenticatedContext();

    const { data: project, error } = await ctx.supabase
      .from("projects")
      .select("*")
      .eq("id", id)
      .eq("organisation_id", ctx.organisation.id)
      .single();

    if (error || !project) {
      return jsonError("NOT_FOUND", "Project not found in your organisation.", 404);
    }

    const [milestonesRes, evidenceRes, txRes, auditRes] = await Promise.all([
      ctx.supabase
        .from("milestones")
        .select("*")
        .eq("project_id", id)
        .order("sequence", { ascending: true }),
      ctx.supabase
        .from("evidence")
        .select("*")
        .eq("project_id", id)
        .order("created_at", { ascending: false }),
      ctx.supabase
        .from("transaction_records")
        .select("*")
        .eq("project_id", id)
        .order("created_at", { ascending: false }),
      ctx.supabase
        .from("audit_events")
        .select("*")
        .eq("project_id", id)
        .order("created_at", { ascending: false }),
    ]);

    return jsonOk({
      project,
      organisation: ctx.organisation,
      membership: ctx.membership,
      milestones: milestonesRes.data ?? [],
      evidence: evidenceRes.data ?? [],
      transactions: txRes.data ?? [],
      auditEvents: auditRes.data ?? [],
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const id = uuidSchema.parse(rawId);
    const ctx = await requireAuthenticatedContext();
    assertOrgRole(ctx.membership, ["owner", "reviewer"], "updating project visibility");

    const body = patchProjectSchema.parse(await req.json());
    const { data: project, error } = await ctx.supabase
      .from("projects")
      .update(body)
      .eq("id", id)
      .eq("organisation_id", ctx.organisation.id)
      .select("*")
      .single();

    if (error || !project) {
      return jsonError("NOT_FOUND", "Project not found.", 404);
    }

    return jsonOk({ project });
  } catch (error) {
    return handleApiError(error);
  }
}
