import { AppShell } from "@/components/layout/AppShell";

export default function DashboardLoading() {
  return (
    <AppShell title="Loading Workspace" subtitle="Fetching verified escrow and project records">
      <div className="space-y-6 animate-pulse">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"
            >
              <div className="h-3 w-28 rounded bg-slate-200" />
              <div className="mt-5 h-7 w-20 rounded bg-slate-200" />
              <div className="mt-3 h-2.5 w-36 rounded bg-slate-100" />
            </div>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-[1.35fr_0.85fr]">
          <div className="h-72 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft" />
          <div className="h-72 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft" />
        </div>
      </div>
    </AppShell>
  );
}
