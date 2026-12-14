export type EscrowType = "multi-release";

export interface MultiReleaseRolesPayload {
  approver: string;
  serviceProvider: string;
  platformAddress: string;
  releaseSigner: string;
  disputeResolver: string;
}

export interface MultiReleaseMilestonePayload {
  description: string;
  amount: number;
  receiver: string;
}

export interface TrustlinePayload {
  symbol: string;
  address: string;
}

export interface DeployMultiReleaseEscrowPayload {
  signer: string;
  engagementId: string;
  title: string;
  description: string;
  roles: MultiReleaseRolesPayload;
  platformFee: number;
  milestones: MultiReleaseMilestonePayload[];
  trustline: TrustlinePayload;
}

export interface FundEscrowPayload {
  contractId: string;
  signer: string;
  amount: number;
}

export interface ChangeMilestoneStatusPayload {
  contractId: string;
  milestoneIndex: string;
  newStatus: string;
  newEvidence?: string;
  serviceProvider: string;
}

export interface ApproveMilestonePayload {
  contractId: string;
  milestoneIndex: string;
  approver: string;
  newEvidence?: string;
}

export interface ReleaseMilestoneFundsPayload {
  contractId: string;
  releaseSigner: string;
  milestoneIndex: string;
}

export interface UnsignedTransactionResponse {
  status: "SUCCESS" | "FAILED";
  unsignedTransaction?: string;
  message?: string;
}

export interface IndexedMilestoneState {
  description: string;
  amount?: number;
  status?: string;
  evidence?: string;
  approved?: boolean;
  flags?: {
    disputed?: boolean;
    released?: boolean;
    resolved?: boolean;
    approved?: boolean;
  };
}

export interface IndexedEscrowState {
  contractId?: string;
  signer?: string;
  type?: string;
  engagementId?: string;
  title?: string;
  description?: string;
  amount?: number;
  balance?: number;
  platformFee?: number;
  isActive?: boolean;
  roles?: Record<string, string>;
  trustline?: {
    address?: string;
    name?: string;
    symbol?: string;
  };
  milestones?: IndexedMilestoneState[];
}

export interface SendTransactionResponse {
  status: "SUCCESS" | "FAILED";
  message: string;
  contractId?: string;
  escrow?: IndexedEscrowState;
  txHash?: string;
}

export interface EscrowBalanceItem {
  address: string;
  balance: number;
}
