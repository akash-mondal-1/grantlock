import { getOptionalUserContext } from "@/lib/security/auth-context";
import { verifyTransactionOnChain, type OnChainTxVerification } from "@/lib/stellar/horizon";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchEscrowStateFromTrustlessWork } from "@/lib/trustless-work/escrow-service";
import { isUuid } from "@/lib/validation/schemas";
import type { IndexedEscrowState } from "@/lib/trustless-work/types";
import type {
  AuditEvent,
  Milestone,
  Organisation,
  OrganisationMember,
  Project,
  TransactionRecord,
} from "@/types/grantlock";

export interface WorkspaceDashboardData {
  configured: boolean;
  authenticated: boolean;
  userEmail: string | null;
  organisation: Organisation | null;
  membership: OrganisationMember | null;
  projects: Array<Project & { milestones: Milestone[] }>;
  recentEvents: AuditEvent[];
  recentTransactions: TransactionRecord[];
  metrics: {
    escrowedAmount: number;
    activeProjectsCount: number;
    awaitingReviewCount: number;
    verifiedReleasesCount: number;
    releasedAmount: number;
  };
}

export async function getWorkspaceDashboardData(): Promise<WorkspaceDashboardData> {
  const ctx = await getOptionalUserContext();
  const emptyMetrics = {
    escrowedAmount: 0,
    activeProjectsCount: 0,
    awaitingReviewCount: 0,
    verifiedReleasesCount: 0,
    releasedAmount: 0,
  };

  if (!ctx.configured || !ctx.user || !ctx.organisation) {
    return {
      configured: ctx.configured,
      authenticated: Boolean(ctx.user),
      userEmail: ctx.user?.email ?? null,
      organisation: ctx.organisation,
      membership: ctx.membership,
      projects: [],
      recentEvents: [],
      recentTransactions: [],
      metrics: emptyMetrics,
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      configured: false,
      authenticated: false,
      userEmail: null,
      organisation: null,
      membership: null,
      projects: [],
      recentEvents: [],
      recentTransactions: [],
      metrics: emptyMetrics,
    };
  }

  const { data: projectsData } = await supabase
    .from("projects")
    .select("*, milestones(*)")
    .eq("organisation_id", ctx.organisation.id)
    .order("created_at", { ascending: false });

  const projects = ((projectsData ?? []) as Array<Project & { milestones: Milestone[] }>).map(
    (p) => ({
      ...p,
      milestones: (p.milestones ?? []).slice().sort((a, b) => a.sequence - b.sequence),
    })
  );

  const projectIds = projects.map((p) => p.id);

  let recentEvents: AuditEvent[] = [];
  let recentTransactions: TransactionRecord[] = [];

  if (projectIds.length > 0) {
    const [eventsRes, txRes] = await Promise.all([
      supabase
        .from("audit_events")
        .select("*")
        .in("project_id", projectIds)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("transaction_records")
        .select("*")
        .in("project_id", projectIds)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    recentEvents = (eventsRes.data as AuditEvent[]) ?? [];
    recentTransactions = (txRes.data as TransactionRecord[]) ?? [];
  }

  let escrowedAmount = 0;
  let activeProjectsCount = 0;
  let awaitingReviewCount = 0;
  let verifiedReleasesCount = 0;
  let releasedAmount = 0;

  for (const project of projects) {
    if (["deployed", "funded", "active"].includes(project.status)) {
      activeProjectsCount += 1;
    }

    const projectReleased = project.milestones
      .filter((m) => m.status === "released")
      .reduce((sum, m) => sum + Number(m.amount || 0), 0);

    releasedAmount += projectReleased;

    const funded = Number(project.funded_amount || 0);
    if (project.escrow_contract_id && funded > 0) {
      escrowedAmount += Math.max(0, funded - projectReleased);
    }

    for (const m of project.milestones) {
      if (m.status === "submitted") awaitingReviewCount += 1;
      if (m.status === "released" && m.transaction_hash) verifiedReleasesCount += 1;
    }
  }

  return {
    configured: true,
    authenticated: true,
    userEmail: ctx.user.email ?? null,
    organisation: ctx.organisation,
    membership: ctx.membership,
    projects,
    recentEvents,
    recentTransactions,
    metrics: {
      escrowedAmount,
      activeProjectsCount,
      awaitingReviewCount,
      verifiedReleasesCount,
      releasedAmount,
    },
  };
}

export interface PublicTransparencyView {
  found: boolean;
  isPublic: boolean;
  configured: boolean;
  project: {
    id: string;
    name: string;
    description: string;
    public_summary: string;
    goal_amount: string;
    funded_amount: string;
    asset_code: string;
    escrow_contract_id: string | null;
    deploy_tx_hash: string | null;
    fund_tx_hash: string | null;
    status: string;
    created_at: string;
    updated_at: string;
  } | null;
  organisationName: string | null;
  milestones: Array<{
    id: string;
    title: string;
    description: string;
    amount: string;
    sequence: number;
    status: string;
    evidence_hash: string | null;
    public_update: string;
    transaction_hash: string | null;
    submitted_at: string | null;
    approved_at: string | null;
    released_at: string | null;
  }>;
  transactions: Array<{
    id: string;
    action_type: string;
    tx_hash: string;
    milestone_index: number | null;
    amount: string | null;
    asset_code: string | null;
    verification_status: string;
    ledger_number: number | null;
    verified_at: string | null;
    created_at: string;
    liveVerification: OnChainTxVerification | null;
  }>;
  publicEvents: Array<{
    id: string;
    event_type: string;
    tx_hash: string | null;
    details: Record<string, unknown>;
    created_at: string;
  }>;
  trustlessWorkState: {
    available: boolean;
    escrow: IndexedEscrowState | null;
    error?: string;
  };
}

export async function getPublicTransparencyProject(
  projectId: string
): Promise<PublicTransparencyView> {
  if (!isUuid(projectId)) {
    return {
      found: false,
      isPublic: false,
      configured: true,
      project: null,
      organisationName: null,
      milestones: [],
      transactions: [],
      publicEvents: [],
      trustlessWorkState: { available: false, escrow: null },
    };
  }

  const admin = createSupabaseAdminClient();
  const server = await createSupabaseServerClient();
  const client = admin ?? server;

  if (!client) {
    return {
      found: false,
      isPublic: false,
      configured: false,
      project: null,
      organisationName: null,
      milestones: [],
      transactions: [],
      publicEvents: [],
      trustlessWorkState: { available: false, escrow: null },
    };
  }

  const { data: project } = await client
    .from("projects")
    .select(
      "id, organisation_id, name, description, public_summary, goal_amount, funded_amount, asset_code, escrow_contract_id, deploy_tx_hash, fund_tx_hash, is_public, status, created_at, updated_at"
    )
    .eq("id", projectId)
    .maybeSingle();

  if (!project) {
    return {
      found: false,
      isPublic: false,
      configured: true,
      project: null,
      organisationName: null,
      milestones: [],
      transactions: [],
      publicEvents: [],
      trustlessWorkState: { available: false, escrow: null },
    };
  }

  if (!project.is_public) {
    return {
      found: true,
      isPublic: false,
      configured: true,
      project: null,
      organisationName: null,
      milestones: [],
      transactions: [],
      publicEvents: [],
      trustlessWorkState: { available: false, escrow: null },
    };
  }

  const [orgRes, milestonesRes, txRes, eventsRes, twState] = await Promise.all([
    client
      .from("organisations")
      .select("name, verified_public")
      .eq("id", project.organisation_id)
      .maybeSingle(),
    client
      .from("milestones")
      .select(
        "id, title, description, amount, sequence, status, evidence_hash, public_update, transaction_hash, submitted_at, approved_at, released_at"
      )
      .eq("project_id", projectId)
      .order("sequence", { ascending: true }),
    client
      .from("transaction_records")
      .select(
        "id, action_type, tx_hash, milestone_index, amount, asset_code, verification_status, ledger_number, verified_at, created_at"
      )
      .eq("project_id", projectId)
      .order("created_at", { ascending: false }),
    client
      .from("audit_events")
      .select("id, event_type, tx_hash, details, created_at")
      .eq("project_id", projectId)
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .limit(30),
    project.escrow_contract_id
      ? fetchEscrowStateFromTrustlessWork(project.escrow_contract_id, true)
      : Promise.resolve({ available: false, escrow: null }),
  ]);

  const txRows = (txRes.data ?? []) as Array<{
    id: string;
    action_type: string;
    tx_hash: string;
    milestone_index: number | null;
    amount: string | null;
    asset_code: string | null;
    verification_status: string;
    ledger_number: number | null;
    verified_at: string | null;
    created_at: string;
  }>;

  // Independently verify up to the latest 12 transactions on Stellar Testnet Horizon
  const verifiedList = await Promise.all(
    txRows.slice(0, 12).map(async (tx) => ({
      ...tx,
      liveVerification: await verifyTransactionOnChain(tx.tx_hash),
    }))
  );

  const restTx = txRows.slice(12).map((tx) => ({
    ...tx,
    liveVerification: null,
  }));

  return {
    found: true,
    isPublic: true,
    configured: true,
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      public_summary: project.public_summary,
      goal_amount: project.goal_amount,
      funded_amount: project.funded_amount,
      asset_code: project.asset_code,
      escrow_contract_id: project.escrow_contract_id,
      deploy_tx_hash: project.deploy_tx_hash,
      fund_tx_hash: project.fund_tx_hash,
      status: project.status,
      created_at: project.created_at,
      updated_at: project.updated_at,
    },
    organisationName: orgRes.data?.verified_public ? orgRes.data.name : null,
    milestones: milestonesRes.data ?? [],
    transactions: [...verifiedList, ...restTx],
    publicEvents: (eventsRes.data ?? []) as PublicTransparencyView["publicEvents"],
    trustlessWorkState: twState,
  };
}
