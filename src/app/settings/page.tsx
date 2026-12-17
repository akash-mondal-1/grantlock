import { CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { AuthPanel } from "@/components/auth/AuthPanel";
import { AppShell } from "@/components/layout/AppShell";
import { OrganisationSettingsForm } from "@/components/settings/OrganisationSettingsForm";
import { SettingsWalletReadiness } from "@/components/wallet/SettingsWalletReadiness";
import { getWorkspaceDashboardData } from "@/lib/data/workspace";
import { getSupabasePublicEnv, getSupabaseServiceRoleKey } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

function StatusItem({ label, ready }: { label: string; ready: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs">
      <span className="font-medium text-ink">{label}</span>
      {ready ? (
        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
          <CheckCircle2 size={14} /> Configured
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
          <ShieldAlert size={14} /> Missing
        </span>
      )}
    </div>
  );
}

export default async function SettingsPage() {
  const data = await getWorkspaceDashboardData();
  const supaEnv = getSupabasePublicEnv();
  const twConfigured = Boolean(process.env.TRUSTLESS_WORK_API_KEY?.trim());
  const adminConfigured = Boolean(supaEnv.configured && getSupabaseServiceRoleKey());

  return (
    <AppShell
      title="Organisation & System Settings"
      subtitle="Authentication, server environment readiness, and Stellar Testnet wallet guide"
    >
      <div className="space-y-6">
        <AuthPanel
          configured={data.configured}
          userEmail={data.userEmail}
          organisationName={data.organisation?.name}
          role={data.membership?.role}
        />

        {data.organisation && (
          <OrganisationSettingsForm
            organisation={data.organisation}
            canEdit={data.membership?.role === "owner"}
          />
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <SettingsWalletReadiness />
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-brand" />
            <h2 className="text-base font-bold text-ink">
              Server Integration Readiness
            </h2>
          </div>
          <p className="mt-1 text-xs text-muted">
            Evaluated strictly on the server. Secret values are never sent to the
            browser.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <StatusItem label="Trustless Work Testnet API Key" ready={twConfigured} />
            <StatusItem label="Supabase Public URL & Anon Key" ready={supaEnv.configured} />
            <StatusItem
              label="Supabase Service Role Key (Signed Evidence URLs & Public View)"
              ready={adminConfigured}
            />
            <StatusItem
              label={`Network: ${process.env.STELLAR_NETWORK?.trim() || "testnet"}`}
              ready={(process.env.STELLAR_NETWORK?.trim() || "testnet") === "testnet"}
            />
          </div>
        </section>
      </div>
    </AppShell>
  );
}
