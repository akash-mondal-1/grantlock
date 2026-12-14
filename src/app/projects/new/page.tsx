import { AppShell } from "@/components/layout/AppShell";
import { CreateProjectForm } from "@/components/projects/CreateProjectForm";
import { getOptionalUserContext } from "@/lib/security/auth-context";

export const dynamic = "force-dynamic";

export default async function NewProjectPage() {
  const ctx = await getOptionalUserContext();

  return (
    <AppShell
      title="Create Community Project"
      subtitle="Define milestones, Stellar role wallets, and prepare Trustless Work multi-release escrow"
    >
      <div className="mx-auto max-w-4xl">
        <CreateProjectForm authenticated={Boolean(ctx.user)} />
      </div>
    </AppShell>
  );
}
