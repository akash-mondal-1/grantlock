import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { MilestoneReviewClient } from "@/components/projects/MilestoneReviewClient";
import { requireAuthenticatedContext } from "@/lib/security/auth-context";
import { isUuid } from "@/lib/validation/schemas";
import type { EvidenceRecord, Milestone, Project } from "@/types/grantlock";

export const dynamic = "force-dynamic";

export default async function ProjectReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }

  let ctx;
  try {
    ctx = await requireAuthenticatedContext();
  } catch {
    return (
      <AppShell title="Milestone Evidence Review" subtitle="Authentication required">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
          Please{" "}
          <Link href="/dashboard" className="font-bold underline">
            sign in
          </Link>{" "}
          to inspect private milestone evidence.
        </div>
      </AppShell>
    );
  }

  const { data: project } = await ctx.supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .eq("organisation_id", ctx.organisation.id)
    .single();

  if (!project) {
    notFound();
  }

  const [milestonesRes, evidenceRes] = await Promise.all([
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
  ]);

  return (
    <AppShell
      title={`Evidence Review · ${project.name}`}
      subtitle="Manual NGO inspection of private delivery files and SHA-256 digests"
    >
      <MilestoneReviewClient
        project={project as Project}
        milestones={(milestonesRes.data as Milestone[]) ?? []}
        evidence={(evidenceRes.data as EvidenceRecord[]) ?? []}
        userRole={ctx.membership.role}
      />
    </AppShell>
  );
}
