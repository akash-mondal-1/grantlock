import { WalletConnect } from "@/components/wallet-connect";
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Bell,
  Blocks,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  FileCheck2,
  FolderKanban,
  Globe2,
  HandCoins,
  LayoutDashboard,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Sparkles,
  Wallet
} from "lucide-react";

const navigation = [
  { label: "Overview", icon: LayoutDashboard, active: true, href: "#overview" },
  { label: "My projects", icon: FolderKanban, href: "#projects" },
  { label: "Milestone reviews", icon: FileCheck2, href: "#reviews", count: "0" },
  { label: "Activity log", icon: Activity, href: "#activity" }
];

const metrics = [
  { label: "Total in escrow", value: "—", note: "Connect Stellar to view balances", icon: LockKeyhole },
  { label: "Active projects", value: "0", note: "No projects created yet", icon: Blocks },
  { label: "Pending reviews", value: "0", note: "Evidence awaiting your review", icon: Clock3 },
  { label: "Released to providers", value: "—", note: "Verified payments will appear here", icon: HandCoins }
];

export default function Home() {
  return (
    <main className="app-shell" id="overview">
      <aside className="sidebar">
        <a className="brand" href="#overview" aria-label="GrantLock home">
          <span className="brand-mark"><ShieldCheck size={21} strokeWidth={2.2} /></span>
          <span className="brand-name">grant<span>lock</span><small>IMPACT, ACCOUNTED FOR</small></span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-switch">
          <span className="workspace-avatar">N</span>
          <span className="workspace-copy"><strong>NGO workspace</strong><small>Test environment</small></span>
          <ChevronDown size={15} />
        </div>

        <div className="nav-label">MENU</div>
        <nav className="navigation" aria-label="Main navigation">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <a className={item.active ? "nav-item active" : "nav-item"} href={item.href} key={item.label}>
                <Icon size={18} />
                <span>{item.label}</span>
                {item.count && <span className="nav-count">{item.count}</span>}
              </a>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="network-card">
            <span className="network-dot" />
            <div><strong>Stellar Testnet</strong><small>Development network</small></div>
            <span className="network-live">●</span>
          </div>
          <a className="nav-item" href="#help"><CircleHelp size={18} /><span>Help & documentation</span></a>
          <div className="profile">
            <div className="profile-avatar">AM</div>
            <div className="profile-copy"><strong>NGO Admin</strong><small>Workspace owner</small></div>
            <ChevronDown size={15} />
          </div>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> <strong>Overview</strong></div>
          <div className="topbar-actions">
            <span className="testnet-pill"><span /> TESTNET MODE</span>
            <WalletConnect />
            <button className="icon-button" aria-label="Notifications"><Bell size={18} /><i /></button>
            <div className="top-avatar">AM</div>
          </div>
        </header>

        <div className="content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow"><Sparkles size={13} /> YOUR IMPACT, MADE VISIBLE</div>
              <h1>Good morning, Admin <span>✳</span></h1>
              <p className="welcome-subtitle">Here’s what’s happening across your funded projects.</p>
            </div>
            <a className="primary-button" href="#create-project"><Plus size={17} /> Create a project</a>
          </section>

          <section className="trust-banner">
            <div className="banner-icon"><ShieldCheck size={22} /></div>
            <div className="banner-copy">
              <strong>Every milestone. Every release. Accounted for.</strong>
              <p>GrantLock connects project evidence with staged payments, so donors can follow progress with confidence.</p>
            </div>
            <a href="#how-it-works">How it works <ArrowRight size={15} /></a>
          </section>

          <section className="metrics-grid" aria-label="Workspace metrics">
            {metrics.map((metric) => {
              const Icon = metric.icon;
              return (
                <article className="metric-card" key={metric.label}>
                  <div className="metric-top"><span>{metric.label}</span><span className="metric-icon"><Icon size={17} /></span></div>
                  <div className="metric-value">{metric.value}</div>
                  <div className="metric-note">{metric.note}</div>
                </article>
              );
            })}
          </section>

          <section className="section-grid">
            <article className="panel-card projects-card" id="projects">
              <div className="panel-heading">
                <div><h2>Your projects</h2><p>Track funding and milestone progress</p></div>
                <a className="text-link" href="#create-project">View all <ArrowUpRight size={14} /></a>
              </div>
              <div className="empty-state">
                <div className="empty-illustration"><FolderKanban size={27} /></div>
                <h3>Your first project starts here</h3>
                <p>Create a project, define its milestones, and assign the provider who will receive payments.</p>
                <a className="secondary-button" href="#create-project"><Plus size={16} /> Create your first project</a>
              </div>
            </article>

            <article className="panel-card activity-card" id="activity">
              <div className="panel-heading">
                <div><h2>Recent activity</h2><p>A transparent record of project actions</p></div>
                <span className="activity-filter">All activity <ChevronDown size={13} /></span>
              </div>
              <div className="activity-empty">
                <div className="activity-icon"><Activity size={19} /></div>
                <div><strong>No activity yet</strong><p>Project creation, evidence reviews and verified transactions will appear here.</p></div>
              </div>
              <div className="activity-foot"><Globe2 size={14} /> Activity is recorded as your workspace is used.</div>
            </article>
          </section>

          <section className="bottom-grid">
            <article className="setup-card" id="create-project">
              <div className="setup-kicker">GET STARTED</div>
              <h2>Set up your first milestone-funded project</h2>
              <p>We’ll guide you through the essentials before any funds move on-chain.</p>
              <div className="setup-steps">
                <span><i>1</i> Connect wallet</span>
                <span><i>2</i> Define milestones</span>
                <span><i>3</i> Fund escrow</span>
              </div>
              <span className="setup-status"><Clock3 size={14} /> Project creation flow is being implemented</span>
            </article>
            <article className="how-card" id="how-it-works">
              <div className="how-icon"><Banknote size={19} /></div>
              <h3>How GrantLock protects funds</h3>
              <ul>
                <li><CheckCircle2 size={15} /> Funds are held in an escrow workflow.</li>
                <li><CheckCircle2 size={15} /> Providers submit milestone evidence.</li>
                <li><CheckCircle2 size={15} /> Approved releases are verified on Stellar.</li>
              </ul>
              <a href="#help">Explore the workflow <ArrowRight size={14} /></a>
            </article>
          </section>

          <footer className="footer" id="help">
            <span>© 2026 GrantLock · Built for transparent impact.</span>
            <span><span className="footer-dot" /> Stellar Testnet · Demo environment</span>
          </footer>
        </div>
      </section>
    </main>
  );
}
