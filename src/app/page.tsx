import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  FileLock2,
  Github,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wallet,
  Waves,
} from "lucide-react";

const LIFECYCLE_STAGES = [
  {
    step: "01",
    title: "Deploy Multi-Release Escrow",
    role: "NGO Owner Wallet",
    detail:
      "Configure milestones, target stablecoin (USDC / EURC), and Stellar role addresses. Sign deployment via Albedo or Varial / Freighter.",
    badge: "Soroban Contract",
  },
  {
    step: "02",
    title: "Fund Escrow On-Chain",
    role: "Funder / NGO Treasury",
    detail:
      "Verify active Stellar trustline and deposit funds into the non-custodial Trustless Work escrow contract before field work begins.",
    badge: "Horizon Verified",
  },
  {
    step: "03",
    title: "Submit Private Evidence",
    role: "Service Provider",
    detail:
      "Upload invoices, site photos, or completion reports to private Supabase Storage. A SHA-256 fingerprint is anchored without exposing files.",
    badge: "SHA-256 + Private Bucket",
  },
  {
    step: "04",
    title: "Review & Approve Milestone",
    role: "NGO Approver",
    detail:
      "Authorised reviewers inspect evidence via short-lived signed URLs and sign milestone approval—never automated, never bypassed.",
    badge: "Human Sign-Off",
  },
  {
    step: "05",
    title: "Release Funds & Verify Publicly",
    role: "Release Signer",
    detail:
      "Release eligible milestone funds on-chain. Only Horizon-verified transactions appear as released on the public transparency page.",
    badge: "Stellar Expert Link",
  },
];

const ROLES = [
  {
    title: "NGOs & Grantmakers",
    icon: ShieldCheck,
    summary:
      "Define milestone deliverables, retain strict review authority, and demonstrate verifiable fund stewardship to institutional and community donors.",
    capabilities: [
      "Create structured multi-milestone budgets",
      "Inspect private evidence with signed access",
      "Enforce role-matched wallet signatures",
    ],
  },
  {
    title: "Donors & Communities",
    icon: Eye,
    summary:
      "Open any public transparency URL to verify what was funded, which milestones were approved, and which Stellar Testnet transactions settled.",
    capabilities: [
      "Distinguish DB records from on-chain state",
      "Verify SHA-256 evidence hashes without private leaks",
      "Inspect live Trustless Work & Horizon confirmations",
    ],
  },
  {
    title: "Service Providers",
    icon: UserCheck,
    summary:
      "Start community work knowing milestone capital is already locked in a non-custodial Stellar escrow before delivery begins.",
    capabilities: [
      "Clear milestone scope and payout amounts",
      "Upload private delivery documentation",
      "Direct stablecoin settlement upon approval",
    ],
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
              <Waves size={18} />
            </span>
            <div>
              <span className="block text-base font-bold tracking-tight text-ink">
                GrantLock
              </span>
              <span className="block text-[11px] text-muted">
                Every milestone. Every rupee accountable.
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#how-it-works" className="hover:text-ink">
              How it works
            </a>
            <a href="#roles" className="hover:text-ink">
              Roles
            </a>
            <a href="#security" className="hover:text-ink">
              Privacy & Verification
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-700 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              STELLAR TESTNET
            </span>
            <a
              href="https://github.com/akash-mondal-1/grantlock"
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 hover:text-ink"
              aria-label="GrantLock GitHub repository"
            >
              <Github size={17} />
            </a>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              Open Dashboard
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pt-8 pb-12 sm:px-6 lg:px-8 lg:pt-12">
        <div className="overflow-hidden rounded-3xl border border-slate-800 bg-midnight text-white shadow-elevated">
          <div className="grid gap-10 px-6 py-10 sm:px-10 sm:py-14 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-blue-200">
                <Sparkles size={13} />
                Funding should follow proof · Stellar Testnet
              </div>

              <h1 className="mt-5 text-3xl font-bold leading-[1.12] tracking-tight sm:text-5xl">
                Funding with proof.
                <br />
                <span className="text-blue-300">Impact you can verify.</span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-7 text-slate-300">
                GrantLock helps community organisations secure project funding, prove
                milestone delivery, and release payments with transparent Stellar escrow.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover"
                >
                  Open NGO Dashboard
                  <ArrowRight size={16} />
                </Link>
                <Link
                  href="/projects/new"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Create Project
                </Link>
                <a
                  href="https://stellar.expert/explorer/testnet"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Stellar Expert Testnet
                  <ArrowUpRight size={14} />
                </a>
              </div>

              <div className="mt-9 grid grid-cols-3 gap-4 border-t border-white/10 pt-6 text-xs">
                <div>
                  <p className="font-semibold text-white">Milestone Escrow</p>
                  <p className="mt-1 text-slate-400">
                    Multi-release Soroban contracts via Trustless Work
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-white">Private Evidence</p>
                  <p className="mt-1 text-slate-400">
                    Encrypted storage + SHA-256 proof hashes
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-white">Public Audit</p>
                  <p className="mt-1 text-slate-400">
                    Independently verified Horizon TX references
                  </p>
                </div>
              </div>
            </div>

            {/* Product Architecture Visual */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/90 p-5 shadow-inner">
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                    Verifiable Escrow Pipeline
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Multi-release role separation on Soroban
                  </p>
                </div>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  Non-custodial
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {[
                  {
                    label: "Escrow Contract",
                    detail: "Trustless Work Multi-Release Deployer",
                    status: "Wallet-signed XDR",
                    icon: Layers,
                  },
                  {
                    label: "Delivery Evidence",
                    detail: "Private Bucket + SHA-256 Digest",
                    status: "Never public URLs",
                    icon: FileLock2,
                  },
                  {
                    label: "Approver Review",
                    detail: "Manual NGO inspection & sign-off",
                    status: "Role enforced",
                    icon: UserCheck,
                  },
                  {
                    label: "On-Chain Release",
                    detail: "Horizon-verified settlement hash",
                    status: "Stellar Expert",
                    icon: CheckCircle2,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/20 text-blue-300">
                        <item.icon size={16} />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-white">{item.label}</p>
                        <p className="text-[11px] text-slate-400">{item.detail}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-slate-300">
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-brand">
            End-to-End Accountability
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            How milestone-based escrow works in GrantLock
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            Trustless Work provides the non-custodial Soroban escrow contracts. GrantLock
            coordinates NGO governance, private evidence collection, manual approval, and
            public donor verification around it.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-5">
          {LIFECYCLE_STAGES.map((stage) => (
            <div
              key={stage.step}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-brand">
                    STEP {stage.step}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {stage.badge}
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-bold text-ink">{stage.title}</h3>
                <p className="mt-2 text-xs leading-5 text-muted">{stage.detail}</p>
              </div>
              <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] font-semibold text-slate-700">
                Signer: {stage.role}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {ROLES.map((role) => (
            <div
              key={role.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-subtle text-brand">
                <role.icon size={20} />
              </span>
              <h3 className="mt-4 text-lg font-bold text-ink">{role.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{role.summary}</p>
              <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-700">
                {role.capabilities.map((cap) => (
                  <li key={cap} className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Security & Transparency Boundary */}
      <section id="security" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-10 lg:grid-cols-2">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-brand">
              <Lock size={13} />
              Privacy + Public Verifiability
            </div>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-ink">
              Public transparency without leaking sensitive beneficiary records
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              NGO field evidence often contains beneficiary identities, receipts, or
              vendor invoices that must not be exposed on a public blockchain or public
              bucket. GrantLock keeps files in private storage, hashes them with SHA-256,
              and publishes only approved progress and verified Stellar transaction hashes.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-midnight px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Explore Workspace
                <ArrowRight size={15} />
              </Link>
              <Link
                href="/settings"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Wallet size={15} />
                Wallet & Setup Guide
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="text-sm font-bold text-ink">Kept Strictly Private</h3>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-600">
                <li>• Uploaded invoices, photos & PDF reports</li>
                <li>• Short-lived signed URLs (120s TTL, org only)</li>
                <li>• Internal rejection notes & reviewer emails</li>
                <li>• Server-side Trustless Work API credentials</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
              <h3 className="text-sm font-bold text-emerald-950">Publicly Verifiable</h3>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-emerald-900/80">
                <li>• Approved project scope & milestone amounts</li>
                <li>• Escrow contract ID & live balance state</li>
                <li>• SHA-256 evidence digests (tamper-proof)</li>
                <li>• Horizon-verified release hashes & explorer links</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>GrantLock · Milestone funding infrastructure on Stellar Soroban</span>
          <span>Stellar Testnet · Powered by Trustless Work escrow & Supabase RLS</span>
        </div>
      </footer>
    </div>
  );
}
