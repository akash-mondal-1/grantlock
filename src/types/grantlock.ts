export type OrgRole = "owner" | "reviewer" | "provider" | "viewer";

export type ProjectStatus =
  | "draft"
  | "deployed"
  | "funded"
  | "active"
  | "completed"
  | "paused";

export type MilestoneStatus =
  | "pending"
  | "submitted"
  | "approved"
  | "released"
  | "rejected";

export type TxActionType =
  | "deploy_escrow"
  | "fund_escrow"
  | "change_milestone_status"
  | "approve_milestone"
  | "release_milestone_funds";

export type TxVerificationStatus = "submitted" | "verified" | "failed";

export interface Organisation {
  id: string;
  name: string;
  slug: string;
  description: string;
  primary_wallet: string | null;
  verified_public: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface OrganisationMember {
  id: string;
  organisation_id: string;
  user_id: string;
  role: OrgRole;
  wallet_address: string | null;
  created_at: string;
}

export interface Project {
  id: string;
  organisation_id: string;
  owner_id: string;
  name: string;
  description: string;
  goal_amount: string;
  funded_amount: string;
  asset_code: string;
  asset_issuer: string;
  escrow_type: "multi-release";
  engagement_id: string;
  platform_fee: string;
  approver_wallet: string;
  provider_wallet: string;
  release_signer_wallet: string;
  platform_wallet: string;
  dispute_resolver_wallet: string;
  escrow_contract_id: string | null;
  deploy_tx_hash: string | null;
  fund_tx_hash: string | null;
  is_public: boolean;
  public_summary: string;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

export interface Milestone {
  id: string;
  project_id: string;
  title: string;
  description: string;
  amount: string;
  sequence: number;
  receiver_wallet: string;
  status: MilestoneStatus;
  evidence_object_path: string | null;
  evidence_hash: string | null;
  rejection_reason: string | null;
  public_update: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  transaction_hash: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  released_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface EvidenceRecord {
  id: string;
  project_id: string;
  milestone_id: string;
  uploaded_by: string;
  uploader_wallet: string | null;
  storage_bucket: string;
  object_path: string;
  file_name: string;
  mime_type: string;
  byte_size: number;
  sha256_hash: string;
  notes: string;
  review_status: "pending" | "approved" | "rejected";
  reviewer_id: string | null;
  review_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface TransactionRecord {
  id: string;
  project_id: string;
  milestone_id: string | null;
  initiated_by: string | null;
  signer_wallet: string;
  action_type: TxActionType;
  tx_hash: string;
  contract_id: string | null;
  milestone_index: number | null;
  amount: string | null;
  asset_code: string | null;
  network: string;
  verification_status: TxVerificationStatus;
  ledger_number: number | null;
  verified_at: string | null;
  chain_payload: Record<string, unknown>;
  created_at: string;
}

export interface AuditEvent {
  id: string;
  project_id: string;
  milestone_id: string | null;
  actor_id: string | null;
  actor_wallet: string | null;
  event_type: string;
  tx_hash: string | null;
  is_public: boolean;
  details: Record<string, unknown>;
  created_at: string;
}

export interface ProjectWithDetails extends Project {
  organisation?: Pick<Organisation, "id" | "name" | "slug" | "verified_public"> | null;
  milestones: Milestone[];
  transactions: TransactionRecord[];
  audit_events: AuditEvent[];
}
