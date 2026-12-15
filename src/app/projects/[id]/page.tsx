import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { ProjectDetailClient } from "@/components/projects/ProjectDetailClient";
import { requireAuthenticatedContext } from "@/lib/security/auth-context";
import { isUuid } from "@/lib/validation/schemas";
import type {
  AuditEvent,
  EvidenceRecord,
  Milestone,
  Project,
  TransactionRecord,
} from "@/types/grantlock";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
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
      <AppShell title="Project Workspace" subtitle="Authentication required">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
          Please{" "}
          <Link href="/dashboard" className="font-bold underline">
            sign in on the Dashboard
          </Link>{" "}
          to manage private project milestones and escrow contracts.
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

  return (
    <AppShell
      title={project.name}
      subtitle={`${ctx.organisation.name} · Milestone & Escrow Operations`}
    >
      <ProjectDetailClient
        project={project as Project}
        milestones={(milestonesRes.data as Milestone[]) ?? []}
        evidence={(evidenceRes.data as EvidenceRecord[]) ?? []}
        transactions={(txRes.data as TransactionRecord[]) ?? []}
        auditEvents={(auditRes.data as AuditEvent[]) ?? []}
        userRole={ctx.membership.role}
      />
    </AppShell>
  );
}
