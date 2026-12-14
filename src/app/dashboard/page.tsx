import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  CircleDollarSign,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  FolderKanban,
  Plus,
  ShieldAlert,
} from "lucide-react";
import { AuthPanel } from "@/components/auth/AuthPanel";
import { AppShell } from "@/components/layout/AppShell";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge, projectTone } from "@/components/ui/StatusBadge";
import { getWorkspaceDashboardData } from "@/lib/data/workspace";
import { explorerContractUrl, explorerTxUrl } from "@/lib/stellar/horizon";

export const dynamic = "force-dynamic";

function formatAmount(val: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

export default async function DashboardPage() {
  const data = await getWorkspaceDashboardData();

  const kpis = [
    {
      label: "Verified Escrow Balance",
      value: data.authenticated ? `$${formatAmount(data.metrics.escrowedAmount)}` : "—",
      note: data.authenticated
        ? "Confirmed funded minus released"
        : "Sign in to load verified escrow balances",
      icon: CircleDollarSign,
    },
    {
      label: "Active Projects",
      value: data.authenticated ? String(data.metrics.activeProjectsCount) : "—",
      note: data.authenticated
        ? `${data.projects.length} total project(s)`
        : "Organisation projects appear here",
      icon: ClipboardList,
    },
    {
      label: "Awaiting Review",
      value: data.authenticated ? String(data.metrics.awaitingReviewCount) : "—",
      note: "Submitted milestones pending NGO sign-off",
      icon: FileCheck2,
    },
    {
      label: "Verified Releases",
      value: data.authenticated ? String(data.metrics.verifiedReleasesCount) : "—",
      note: data.authenticated
        ? `$${formatAmount(data.metrics.releasedAmount)} released on Testnet`
        : "Horizon-confirmed payouts",
      icon: BadgeCheck,
    },
  ];

  return (
    <AppShell
      title="NGO Workspace Overview"
      subtitle={
        data.organisation
          ? `${data.organisation.name} · Stellar Testnet Accountability`
          : "Milestone escrow & accountability workspace"
      }
      actions={
        <Link
          href="/projects/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-hover sm:text-sm"
        >
          <Plus size={15} />
          Create project
        </Link>
      }
    >
      {/* Configuration or Authentication Gate */}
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

      {/* KPI Summary Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                {item.label}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-subtle text-brand">
                <item.icon size={16} />
              </span>
            </div>
            <div className="tabular-nums mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {item.value}
            </div>
            <p className="mt-1 text-xs text-muted">{item.note}</p>
          </div>
        ))}
      </section>

      {/* Main Two-Column Content */}
      <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_0.85fr]">
        {/* Active Projects */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-ink">Project Escrows</h2>
              <p className="text-xs text-muted">
                Real database records linked to Trustless Work contracts on Testnet
              </p>
            </div>
            <Link
              href="/projects"
              className="text-xs font-semibold text-brand hover:underline"
            >
              View all
            </Link>
          </div>

          <div className="mt-5">
            {data.projects.length === 0 ? (
              <EmptyState
                icon={FolderKanban}
                title={
                  data.authenticated
                    ? "No projects created yet"
                    : "Sign in to manage projects"
                }
                description={
                  data.authenticated
                    ? "Create your first milestone-based community project, configure Stellar roles, and deploy a Trustless Work escrow."
                    : "Authenticate with Supabase above or configure environment credentials to persist NGO projects."
                }
                actionLabel={data.authenticated ? "Create first project" : "Go to Settings"}
                actionHref={data.authenticated ? "/projects/new" : "/settings"}
              />
            ) : (
              <div className="space-y-4">
                {data.projects.slice(0, 5).map((project) => {
                  const totalMs = project.milestones.length;
                  const releasedMs = project.milestones.filter(
                    (m) => m.status === "released"
                  ).length;
                  const pct = totalMs > 0 ? Math.round((releasedMs / totalMs) * 100) : 0;

                  return (
                    <div
                      key={project.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-slate-300 hover:bg-white"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2.5">
                            <Link
                              href={`/projects/${project.id}`}
                              className="truncate text-sm font-bold text-ink hover:text-brand"
                            >
                              {project.name}
                            </Link>
                            <StatusBadge
                              tone={projectTone(project.status)}
                              label={project.status}
                            />
                          </div>
                          <p className="mt-1 line-clamp-1 text-xs text-muted">
                            {project.description}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="tabular-nums text-sm font-bold text-ink">
                            {Number(project.goal_amount).toLocaleString()} {project.asset_code}
                          </p>
                          <p className="tabular-nums text-[11px] text-muted">
                            Funded: {Number(project.funded_amount).toLocaleString()}{" "}
                            {project.asset_code}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px] text-muted">
                          <span>
                            Milestones released: {releasedMs} / {totalMs}
                          </span>
                          <span className="tabular-nums font-semibold text-ink">{pct}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 text-xs">
                        <div className="flex items-center gap-3">
                          <Link
                            href={`/projects/${project.id}`}
                            className="font-semibold text-brand hover:underline"
                          >
                            Manage milestones
                          </Link>
                          {project.is_public && (
                            <Link
                              href={`/transparency/${project.id}`}
                              className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-ink"
                            >
                              Public view <ArrowUpRight size={12} />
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
                          <span className="inline-flex items-center gap-1 text-[11px] text-amber-700">
                            <ShieldAlert size={12} />
                            Escrow not deployed
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Recent Transactions & Audit Events */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-ink">Recent Activity</h2>
              <p className="text-xs text-muted">
                Server-logged audit events & verified Stellar transactions
              </p>
            </div>
            <Link
              href="/activity"
              className="text-xs font-semibold text-brand hover:underline"
            >
              Full ledger
            </Link>
          </div>

          <div className="mt-5 space-y-3">
            {data.recentTransactions.length === 0 && data.recentEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center">
                <Activity size={20} className="mx-auto text-slate-400" />
                <p className="mt-2 text-sm font-semibold text-ink">No recorded activity</p>
                <p className="mt-1 text-xs text-muted">
                  Escrow deployments, evidence uploads, approvals, and releases will appear
                  here chronologically.
                </p>
              </div>
            ) : (
              data.recentEvents.slice(0, 8).map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold capitalize text-ink">
                      {ev.event_type.replaceAll("_", " ")}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {new Date(ev.created_at).toLocaleString()}
                    </p>
                    {ev.tx_hash && (
                      <a
                        href={explorerTxUrl(ev.tx_hash)}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-brand hover:underline"
                      >
                        TX {ev.tx_hash.slice(0, 8)}…{ev.tx_hash.slice(-6)}
                        <ExternalLink size={10} />
                      </a>
                    )}
                  </div>
                  <Link
                    href={`/projects/${ev.project_id}`}
                    className="shrink-0 text-[11px] font-semibold text-slate-600 hover:text-brand"
                  >
                    Open
                  </Link>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
