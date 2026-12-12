"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight, BadgeCheck, CircleDollarSign, ClipboardList,
  FileCheck2, Github, ShieldCheck, WalletCards, Waves
} from "lucide-react";

type Health = {
  status: string;
  checks: {
    trustlessWorkConfigured: boolean;
    supabaseConfigured: boolean;
    network: string;
  };
};

const steps = [
  { title: "Connect a Stellar wallet", detail: "Connect the wallet that will sign escrow transactions in GrantLock.", icon: WalletCards },
  { title: "Configure private services", detail: "Add your Trustless Work key and Supabase credentials to local environment variables.", icon: ShieldCheck },
  { title: "Create your first project", detail: "Define the provider, funding amount, and milestone schedule.", icon: ClipboardList },
  { title: "Deploy and fund escrow", detail: "Create the escrow on Stellar Testnet and verify its on-chain state.", icon: CircleDollarSign },
];

function StatusPill({ ready, label }: { ready: boolean; label: string }) {
  return <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
    <span className={`h-1.5 w-1.5 rounded-full ${ready ? "bg-emerald-500" : "bg-amber-500"}`} />
    {label}
  </span>;
}

export default function Home() {
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    fetch("/api/health").then((r) => r.json()).then(setHealth).catch(() => setHealth(null));
  }, []);

  return (
    <main className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <a href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white"><Waves size={21} /></span>
            <span><span className="block text-lg font-bold tracking-tight">GrantLock</span><span className="block text-xs text-slate-500">Milestone funding, made accountable</span></span>
          </a>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 sm:inline-flex">STELLAR TESTNET</span>
            <a href="https://github.com/akash-mondal-1/grantlock" target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50" aria-label="GitHub repository"><Github size={18} /></a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <section className="overflow-hidden rounded-3xl bg-slate-950 px-7 py-9 text-white shadow-soft sm:px-10 sm:py-12">
          <div className="max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-blue-200"><ShieldCheck size={14} /> Transparent funding for real-world impact</div>
            <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl">Every milestone.<br /><span className="text-blue-300">Every rupee accountable.</span></h1>
            <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">GrantLock helps NGOs manage community project funding through milestone-based Stellar escrow, evidence review, and publicly verifiable payment records.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#setup" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-500">Start setup <ArrowUpRight size={16} /></a>
              <a href="https://stellar.expert/explorer/testnet" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10">Testnet explorer <ArrowUpRight size={16} /></a>
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Escrowed funds", value: "—", note: "Live data will appear here", icon: CircleDollarSign },
            { label: "Active projects", value: "—", note: "No projects loaded yet", icon: ClipboardList },
            { label: "Pending reviews", value: "—", note: "Evidence awaiting approval", icon: FileCheck2 },
            { label: "Verified releases", value: "—", note: "Confirmed on Stellar", icon: BadgeCheck },
          ].map((item) => <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
            <div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-500">{item.label}</span><item.icon size={18} className="text-blue-700" /></div>
            <div className="mt-4 text-3xl font-bold text-slate-300">{item.value}</div>
            <p className="mt-1 text-xs text-slate-400">{item.note}</p>
          </div>)}
        </section>

        <section id="setup" className="mt-10 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Getting started</p><h2 className="mt-2 text-2xl font-bold">Your GrantLock workspace</h2><p className="mt-2 text-sm text-slate-500">Complete the setup steps to activate the real escrow workflow.</p></div>
              <StatusPill ready={Boolean(health?.checks.trustlessWorkConfigured && health?.checks.supabaseConfigured)} label={health?.checks.trustlessWorkConfigured && health?.checks.supabaseConfigured ? "Services configured" : "Setup required"} />
            </div>
            <div className="mt-7 divide-y divide-slate-100">
              {steps.map((step, index) => <div key={step.title} className="flex gap-4 py-5 first:pt-0 last:pb-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><step.icon size={19} /></span>
                <div className="min-w-0"><div className="flex items-center gap-2"><span className="text-xs font-bold text-slate-400">0{index + 1}</span><h3 className="font-semibold">{step.title}</h3></div><p className="mt-1 text-sm leading-6 text-slate-500">{step.detail}</p></div>
              </div>)}
            </div>
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
              <h3 className="font-semibold">Integration status</h3>
              <p className="mt-1 text-xs text-slate-500">Read from the server. Secret values are never returned.</p>
              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between gap-2"><span className="text-sm text-slate-600">Trustless Work API</span><StatusPill ready={Boolean(health?.checks.trustlessWorkConfigured)} label={health?.checks.trustlessWorkConfigured ? "Configured" : "Missing"} /></div>
                <div className="flex items-center justify-between gap-2"><span className="text-sm text-slate-600">Supabase</span><StatusPill ready={Boolean(health?.checks.supabaseConfigured)} label={health?.checks.supabaseConfigured ? "Configured" : "Missing"} /></div>
                <div className="flex items-center justify-between gap-2"><span className="text-sm text-slate-600">Network</span><span className="text-xs font-semibold uppercase text-blue-700">{health?.checks.network ?? "testnet"}</span></div>
              </div>
            </div>
            <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-6">
              <div className="flex items-center gap-2 text-blue-800"><ShieldCheck size={18} /><h3 className="font-semibold">Security by design</h3></div>
              <p className="mt-3 text-sm leading-6 text-blue-900/75">Evidence files will be stored privately. Public transparency pages will expose only approved project updates and verified transaction references.</p>
            </div>
          </aside>
        </section>
        <footer className="mt-10 flex flex-col gap-2 border-t border-slate-200 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between"><span>GrantLock · Built on Stellar Soroban</span><span>Testnet prototype · No real funds</span></footer>
      </div>
    </main>
  );
}
