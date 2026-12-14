import Link from "next/link";
import { Activity, ExternalLink } from "lucide-react";
import { AuthPanel } from "@/components/auth/AuthPanel";
import { AppShell } from "@/components/layout/AppShell";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getWorkspaceDashboardData } from "@/lib/data/workspace";
import { explorerTxUrl } from "@/lib/stellar/horizon";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const data = await getWorkspaceDashboardData();
  const projectMap = new Map(data.projects.map((p) => [p.id, p]));

  return (
    <AppShell
      title="Audit Trail & Transaction Ledger"
      subtitle="Chronological history of escrow operations, evidence submissions, and Stellar Testnet confirmations"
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

      {data.recentTransactions.length === 0 && data.recentEvents.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No audit events or transactions yet"
          description="Create a project, deploy an escrow contract, and submit evidence to populate the chronological audit ledger."
          actionLabel="View projects"
          actionHref="/projects"
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Verified Transactions */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
            <h2 className="text-base font-bold text-ink">
              Stellar Testnet Transactions ({data.recentTransactions.length})
            </h2>
            <p className="mt-1 text-xs text-muted">
              Server-recorded transactions with Horizon confirmation state.
            </p>
            <div className="mt-4 space-y-3">
              {data.recentTransactions.map((tx) => {
                const proj = projectMap.get(tx.project_id);
                return (
                  <div
                    key={tx.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold capitalize text-ink">
                        {tx.action_type.replaceAll("_", " ")}
                      </span>
                      <StatusBadge
                        tone={
                          tx.verification_status === "verified"
                            ? "success"
                            : tx.verification_status === "failed"
                              ? "danger"
                              : "warning"
                        }
                        label={tx.verification_status}
                      />
                    </div>
                    {proj && (
                      <Link
                        href={`/projects/${proj.id}`}
                        className="mt-1 block font-medium text-brand hover:underline"
                      >
                        {proj.name}
                      </Link>
                    )}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                      <a
                        href={explorerTxUrl(tx.tx_hash)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-brand hover:underline"
                      >
                        {tx.tx_hash.slice(0, 12)}…{tx.tx_hash.slice(-8)}
                        <ExternalLink size={11} />
                      </a>
                      <span>
                        {tx.ledger_number ? `Ledger #${tx.ledger_number} · ` : ""}
                        {new Date(tx.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Audit Events */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
            <h2 className="text-base font-bold text-ink">
              Chronological Audit Events ({data.recentEvents.length})
            </h2>
            <p className="mt-1 text-xs text-muted">
              Governance actions across project creation, evidence uploads, and reviews.
            </p>
            <div className="mt-4 space-y-3">
              {data.recentEvents.map((ev) => {
                const proj = projectMap.get(ev.project_id);
                return (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold capitalize text-ink">
                        {ev.event_type.replaceAll("_", " ")}
                      </span>
                      <span className="text-[11px] text-muted">
                        {new Date(ev.created_at).toLocaleString()}
                      </span>
                    </div>
                    {proj && (
                      <Link
                        href={`/projects/${proj.id}`}
                        className="mt-1 block font-medium text-brand hover:underline"
                      >
                        {proj.name}
                      </Link>
                    )}
                    {ev.tx_hash && (
                      <a
                        href={explorerTxUrl(ev.tx_hash)}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] text-brand hover:underline"
                      >
                        TX {ev.tx_hash.slice(0, 10)}…{ev.tx_hash.slice(-6)}
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
