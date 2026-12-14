import { NextRequest } from "next/server";
import { handleApiError, jsonOk } from "@/lib/security/api-response";
import {
  assertOrgRole,
  getOptionalUserContext,
  requireAuthenticatedContext,
} from "@/lib/security/auth-context";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  SUPPORTED_TESTNET_ASSETS,
  createProjectSchema,
} from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function GET() {
  try {
    const ctx = await getOptionalUserContext();
    if (!ctx.configured || !ctx.user || !ctx.organisation) {
      return jsonOk({
        configured: ctx.configured,
        authenticated: Boolean(ctx.user),
        projects: [],
      });
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return jsonOk({ configured: false, authenticated: false, projects: [] });
    }

    const { data: projects, error } = await supabase
      .from("projects")
      .select("*, milestones(*)")
      .eq("organisation_id", ctx.organisation.id)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    return jsonOk({
      configured: true,
      authenticated: true,
      projects: projects ?? [],
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthenticatedContext();
    assertOrgRole(ctx.membership, ["owner"], "creating a project");

    const raw = await req.json();
    const input = createProjectSchema.parse(raw);
    const asset = SUPPORTED_TESTNET_ASSETS[input.asset_code];
    const engagementId = `GL-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    const platformWallet = input.platform_wallet || input.approver_wallet;
    const disputeResolverWallet = input.dispute_resolver_wallet || input.approver_wallet;

    const { data: project, error: projectErr } = await ctx.supabase
      .from("projects")
      .insert({
        organisation_id: ctx.organisation.id,
        owner_id: ctx.user.id,
        name: input.name,
        description: input.description,
        public_summary: input.public_summary || input.description.slice(0, 280),
        goal_amount: input.goal_amount.toFixed(7),
        funded_amount: "0",
        asset_code: asset.code,
        asset_issuer: asset.issuer,
        escrow_type: "multi-release",
        engagement_id: engagementId,
        platform_fee: input.platform_fee.toFixed(2),
        approver_wallet: input.approver_wallet,
        provider_wallet: input.provider_wallet,
        release_signer_wallet: input.release_signer_wallet,
        platform_wallet: platformWallet,
        dispute_resolver_wallet: disputeResolverWallet,
        is_public: input.is_public,
        status: "draft",
      })
      .select("*")
      .single();

    if (projectErr || !project) {
      throw new Error(projectErr?.message || "Failed to create project.");
    }

    const milestoneRows = input.milestones
      .slice()
      .sort((a, b) => a.sequence - b.sequence)
      .map((m) => ({
        project_id: project.id,
        title: m.title,
        description: m.description,
        amount: m.amount.toFixed(7),
        sequence: m.sequence,
        receiver_wallet: m.receiver_wallet || input.provider_wallet,
        status: "pending",
      }));

    const { data: milestones, error: msErr } = await ctx.supabase
      .from("milestones")
      .insert(milestoneRows)
      .select("*")
      .order("sequence", { ascending: true });

    if (msErr) {
      await ctx.supabase.from("projects").delete().eq("id", project.id);
      throw new Error(msErr.message);
    }

    await ctx.supabase.from("audit_events").insert({
      project_id: project.id,
      actor_id: ctx.user.id,
      actor_wallet: input.approver_wallet,
      event_type: "project_created",
      is_public: input.is_public,
      details: {
        name: input.name,
        goal_amount: input.goal_amount,
        asset_code: asset.code,
        milestone_count: milestoneRows.length,
        engagement_id: engagementId,
      },
    });

    return jsonOk({ project, milestones: milestones ?? [] }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
