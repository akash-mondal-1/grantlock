import Link from "next/link";
import { ArrowUpRight, ExternalLink, FolderKanban, Plus } from "lucide-react";
import { AuthPanel } from "@/components/auth/AuthPanel";
import { AppShell } from "@/components/layout/AppShell";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge, projectTone } from "@/components/ui/StatusBadge";
import { getWorkspaceDashboardData } from "@/lib/data/workspace";
import { explorerContractUrl } from "@/lib/stellar/horizon";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const data = await getWorkspaceDashboardData();

  return (
    <AppShell
      title="Projects Directory"
      subtitle="Manage community projects, milestone schedules, and Stellar escrow contracts"
      actions={
        <Link
          href="/projects/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-hover sm:text-sm"
        >
          <Plus size={15} />
          New project
        </Link>
      }
    >
      {(!data.configured || !data.authenticated) && (
        <div className="mb-6">
          <AuthPanel
            configured={data.configured}
            userEmail={data.userEmail}
            organisationName={data.organisation?.name}
            role={data.membership?.role}
          />
        </div>
      )}

      {data.projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects in your organisation"
          description="Create a project with milestone deliverables, assign a service provider wallet, and deploy a multi-release escrow on Stellar Testnet."
          actionLabel="Create project"
          actionHref="/projects/new"
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {data.projects.map((project) => {
            const releasedCount = project.milestones.filter(
              (m) => m.status === "released"
            ).length;
            const totalCount = project.milestones.length;
            const pct = totalCount > 0 ? Math.round((releasedCount / totalCount) * 100) : 0;

            return (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-soft"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <StatusBadge
                        tone={projectTone(project.status)}
                        label={project.status}
                      />
                      <h2 className="mt-2.5 text-lg font-bold tracking-tight text-ink">
                        <Link
                          href={`/projects/${project.id}`}
                          className="hover:text-brand"
                        >
                          {project.name}
                        </Link>
                      </h2>
                    </div>
                    <div className="text-right">
                      <p className="tabular-nums text-base font-bold text-ink">
                        {Number(project.goal_amount).toLocaleString()} {project.asset_code}
                      </p>
                      <p className="tabular-nums text-xs text-muted">
                        Funded: {Number(project.funded_amount).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">
                    {project.description}
                  </p>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>
                        {releasedCount} of {totalCount} milestones released
                      </span>
                      <span className="tabular-nums font-semibold text-ink">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs">
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/projects/${project.id}`}
                      className="rounded-lg bg-brand px-3 py-1.5 font-semibold text-white hover:bg-brand-hover"
                    >
                      Manage
                    </Link>
                    <Link
                      href={`/projects/${project.id}/review`}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Review queue
                    </Link>
                    {project.is_public && (
                      <Link
                        href={`/transparency/${project.id}`}
                        className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-brand"
                      >
                        Transparency <ArrowUpRight size={13} />
                      </Link>
                    )}
                  </div>

                  {project.escrow_contract_id ? (
                    <a
                      href={explorerContractUrl(project.escrow_contract_id)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700 hover:underline"
                    >
                      {project.escrow_contract_id.slice(0, 6)}…
                      {project.escrow_contract_id.slice(-4)}
                      <ExternalLink size={11} />
                    </a>
                  ) : (
                    <span className="text-[11px] text-amber-700">Draft · No escrow yet</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
