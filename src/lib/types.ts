export type ProjectStatus = "draft" | "active" | "completed" | "paused";
export type MilestoneStatus = "pending" | "submitted" | "approved" | "released" | "rejected";

export interface Project {
  id: string;
  name: string;
  description: string;
  goal_amount: string;
  asset_code: string;
  provider_wallet: string;
  escrow_contract_id: string | null;
  status: ProjectStatus;
  created_at: string;
}

export interface Milestone {
  id: string;
  project_id: string;
  title: string;
  description: string;
  amount: string;
  sequence: number;
  status: MilestoneStatus;
  evidence_hash: string | null;
  transaction_hash: string | null;
}
