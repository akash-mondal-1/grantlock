import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  ExternalLink,
  FileCheck2,
  Lock,
  ShieldCheck,
  Waves,
} from "lucide-react";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusBadge, milestoneTone, projectTone } from "@/components/ui/StatusBadge";
import { getPublicTransparencyProject } from "@/lib/data/workspace";
import { explorerContractUrl, explorerTxUrl } from "@/lib/stellar/horizon";

export const dynamic = "force-dynamic";

export default async function PublicTransparencyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const view = await getPublicTransparencyProject(id);

  if (!view.configured) {
    return (
      <main className="min-h-screen bg-canvas px-4 py-12">
        <div className="mx-auto max-w-3xl rounded-2xl border border-amber-200 bg-white p-8 shadow-soft">
          <h1 className="text-xl font-bold text-ink">
            Public Transparency Unavailable
          </h1>
          <p className="mt-2 text-sm text-muted">
            Supabase credentials are not configured in this environment, so public
            project transparency records cannot be loaded.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"
          >
            <ArrowLeft size={15} /> Return to GrantLock
          </Link>
        </div>
      </main>
    );
  }

  if (!view.found) {
    return (
      <main className="min-h-screen bg-canvas px-4 py-12">
        <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-soft">
          <h1 className="text-xl font-bold text-ink">Project Not Found</h1>
          <p className="mt-2 text-sm text-muted">
            No public project record exists for this transparency identifier.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"
          >
            <ArrowLeft size={15} /> Return to GrantLock
          </Link>
        </div>
      </main>
    );
  }

  if (!view.isPublic || !view.project) {
    return (
      <main className="min-h-screen bg-canvas px-4 py-12">
        <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-soft">
          <div className="flex items-center gap-2 text-slate-700">
            <Lock size={18} />
            <h1 className="text-xl font-bold text-ink">Private Project</h1>
          </div>
          <p className="mt-2 text-sm text-muted">
            The organisation managing this project has restricted public transparency
            visibility.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"
          >
            <ArrowLeft size={15} /> Return to GrantLock
          </Link>
        </div>
      </main>
    );
  }

  const { project, milestones, transactions, trustlessWorkState } = view;
  const releasedMilestones = milestones.filter(
    (m) => m.status === "released" && Boolean(m.transaction_hash)
  );
  const releasedAmount = releasedMilestones.reduce(
    (sum, m) => sum + Number(m.amount),
    0
  );
  const approvedCount = milestones.filter(
    (m) => m.status === "approved" || m.status === "released"
  ).length;
  const completionPct =
    milestones.length > 0
      ? Math.round((releasedMilestones.length / milestones.length) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Public Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white">
              <Waves size={18} />
            </span>
            <div>
              <span className="block text-sm font-bold text-ink">GrantLock</span>
              <span className="block text-[11px] text-muted">
                Public Accountability Ledger
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              STELLAR TESTNET
            </span>
            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-slate-50"
            >
              NGO Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Hero Accountability Summary */}
        <section className="overflow-hidden rounded-3xl border border-slate-800 bg-midnight p-6 text-white shadow-elevated sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                  <ShieldCheck size={13} />
                  Public Transparency Record
                </span>
                <StatusBadge tone={projectTone(project.status)} label={project.status} />
                {view.organisationName ? (
                  <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-blue-200">
                    Organisation: {view.organisationName}
                  </span>
                ) : (
                  <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-slate-300">
                    Verified NGO (Name Not Public)
                  </span>
                )}
              </div>

              <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-4xl">
                {project.name}
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-300 sm:text-base">
                {project.public_summary || project.description}
              </p>
            </div>

            {project.escrow_contract_id && (
              <div className="rounded-2xl border border-white/15 bg-white/5 p-4 text-xs">
                <p className="font-semibold text-slate-300">Soroban Escrow Contract</p>
                <p className="mt-1 font-mono text-white">
                  {project.escrow_contract_id.slice(0, 8)}…
                  {project.escrow_contract_id.slice(-8)}
                </p>
                <a
                  href={explorerContractUrl(project.escrow_contract_id)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 font-semibold text-blue-300 hover:text-blue-200"
                >
                  Inspect on Stellar Expert <ExternalLink size={12} />
                </a>
              </div>
            )}
          </div>

          {/* 5-Question Instant Summary */}
          <div className="mt-8 grid gap-4 border-t border-white/10 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                What Was Promised
              </p>
              <p className="tabular-nums mt-2 text-2xl font-bold text-white">
                {Number(project.goal_amount).toLocaleString()} {project.asset_code}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Across {milestones.length} staged milestone(s)
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                What Was Funded
              </p>
              <p className="tabular-nums mt-2 text-2xl font-bold text-blue-300">
                {Number(project.funded_amount).toLocaleString()} {project.asset_code}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                DB-recorded verified escrow deposit
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                What Was Approved
              </p>
              <p className="tabular-nums mt-2 text-2xl font-bold text-white">
                {approvedCount} / {milestones.length}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Milestones approved after NGO review
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                What Was Actually Paid
              </p>
              <p className="tabular-nums mt-2 text-2xl font-bold text-emerald-300">
                {releasedAmount.toLocaleString()} {project.asset_code}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {completionPct}% verified payout completion
              </p>
            </div>
          </div>
        </section>

        {/* Three-Layer Verification Distinction */}
        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
              Layer 1 · Database Record
            </span>
            <h2 className="mt-3 text-sm font-bold text-ink">
              GrantLock Application Ledger
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Stores project scope, milestone sequence, private evidence SHA-256 hashes,
              and reviewer decisions. Private files are never exposed here.
            </p>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-soft">
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand">
              Layer 2 · Trustless Work Escrow
            </span>
            <h2 className="mt-3 text-sm font-bold text-ink">
              {trustlessWorkState.available && trustlessWorkState.escrow
                ? `Live Balance: ${trustlessWorkState.escrow.balance ?? 0} ${project.asset_code}`
                : project.escrow_contract_id
                  ? "Trustless Work Live State Unavailable"
                  : "Escrow Not Yet Deployed"}
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              {trustlessWorkState.available && trustlessWorkState.escrow
                ? `Validated against Soroban contract (${trustlessWorkState.escrow.milestones?.length ?? milestones.length} contract milestones).`
                : trustlessWorkState.error ||
                  "Live Trustless Work state will appear once the contract is deployed and indexed."}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-soft">
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              Layer 3 · Stellar Horizon Verification
            </span>
            <h2 className="mt-3 text-sm font-bold text-ink">
              {
                transactions.filter(
                  (t) => t.liveVerification?.verified || t.verification_status === "verified"
                ).length
              }{" "}
              Verified Testnet Transaction(s)
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Each transaction hash below is independently checked against Stellar
              Testnet Horizon and linked to Stellar Expert.
            </p>
          </div>
        </section>

        {/* Milestone Timeline */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-ink">
                Milestone Delivery & Payout Timeline
              </h2>
              <p className="text-xs text-muted">
                Verified completion progress: {completionPct}% ({releasedMilestones.length}{" "}
                of {milestones.length} released on-chain)
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted">
              <Lock size={13} className="text-emerald-600" />
              Private evidence files withheld; tamper-proof hashes shown
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {milestones.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-brand">
                        M{String(m.sequence).padStart(2, "0")}
                      </span>
                      <h3 className="text-sm font-bold text-ink">{m.title}</h3>
                      <StatusBadge tone={milestoneTone(m.status)} label={m.status} />
                    </div>
                    <p className="mt-1.5 text-xs leading-5 text-muted">{m.description}</p>
                  </div>
                  <p className="tabular-nums text-base font-bold text-ink">
                    {Number(m.amount).toLocaleString()} {project.asset_code}
                  </p>
                </div>

                {m.public_update && (
                  <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-xs text-slate-800">
                    <strong>Approved public update:</strong> {m.public_update}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                  {m.evidence_hash ? (
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <FileCheck2 size={14} className="text-emerald-600" />
                      <span>Evidence SHA-256:</span>
                      <CopyButton
                        value={m.evidence_hash}
                        label={`${m.evidence_hash.slice(0, 14)}…`}
                      />
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-muted">
                      <Clock size={13} /> Awaiting delivery evidence
                    </span>
                  )}

                  {m.transaction_hash && (
                    <a
                      href={explorerTxUrl(m.transaction_hash)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700 hover:underline"
                    >
                      <BadgeCheck size={14} />
                      Release TX {m.transaction_hash.slice(0, 8)}…
                      {m.transaction_hash.slice(-6)}
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Independent On-Chain Verification Table */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <h2 className="text-base font-bold text-ink">
            Verified Stellar Testnet Transactions
          </h2>
          <p className="mt-1 text-xs text-muted">
            A transaction is marked verified only when Stellar Horizon Testnet confirms
            successful ledger inclusion.
          </p>

          {transactions.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-muted">
              No Stellar Testnet transactions have been submitted for this project yet.
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-2.5 pr-4">Action</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 pr-4">DB Status</th>
                    <th className="py-2.5 pr-4">Live Horizon Check</th>
                    <th className="py-2.5">Stellar Expert</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => {
                    const liveOk = tx.liveVerification?.verified;
                    return (
                      <tr key={tx.id}>
                        <td className="py-3 pr-4 font-semibold capitalize text-ink">
                          {tx.action_type.replaceAll("_", " ")}
                        </td>
                        <td className="tabular-nums py-3 pr-4 text-slate-700">
                          {tx.amount ? `${Number(tx.amount).toLocaleString()} ${tx.asset_code ?? ""}` : "—"}
                        </td>
                        <td className="py-3 pr-4">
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
                        </td>
                        <td className="py-3 pr-4">
                          {tx.liveVerification === null ? (
                            <span className="text-muted">Not queried</span>
                          ) : liveOk ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 size={13} />
                              Confirmed (Ledger #{tx.liveVerification.ledger ?? "—"})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-700">
                              <AlertTriangle size={13} />
                              {tx.liveVerification.error || "Unconfirmed"}
                            </span>
                          )}
                        </td>
                        <td className="py-3">
                          <a
                            href={explorerTxUrl(tx.tx_hash)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-brand hover:underline"
                          >
                            {tx.tx_hash.slice(0, 8)}…{tx.tx_hash.slice(-6)}
                            <ExternalLink size={11} />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="flex flex-col gap-2 border-t border-slate-200 py-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-1.5">
            <CircleDollarSign size={13} />
            GrantLock Public Transparency · Stellar Testnet
          </span>
          <span>
            Private documents remain off-chain in encrypted storage. Only approved
            milestones & verified hashes are displayed.
          </span>
        </footer>
      </main>
    </div>
  );
}
