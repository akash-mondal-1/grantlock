import { z } from "zod";
import {
  positiveAmountSchema,
  sorobanContractIdSchema,
  stellarPublicKeySchema,
} from "@/lib/validation/schemas";

export const deployMultiReleaseSchema = z.object({
  signer: stellarPublicKeySchema,
  engagementId: z.string().trim().min(3).max(64),
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(5).max(2000),
  roles: z.object({
    approver: stellarPublicKeySchema,
    serviceProvider: stellarPublicKeySchema,
    platformAddress: stellarPublicKeySchema,
    releaseSigner: stellarPublicKeySchema,
    disputeResolver: stellarPublicKeySchema,
  }),
  platformFee: z.number().min(0).max(99),
  milestones: z
    .array(
      z.object({
        description: z.string().trim().min(3).max(600),
        amount: positiveAmountSchema,
        receiver: stellarPublicKeySchema,
      })
    )
    .min(1)
    .max(50),
  trustline: z.object({
    symbol: z.string().trim().min(2).max(12),
    address: stellarPublicKeySchema,
  }),
});

export const fundEscrowSchema = z.object({
  contractId: sorobanContractIdSchema,
  signer: stellarPublicKeySchema,
  amount: positiveAmountSchema,
});

export const changeMilestoneStatusSchema = z.object({
  contractId: sorobanContractIdSchema,
  milestoneIndex: z.string().regex(/^\d+$/, "milestoneIndex must be a non-negative integer string."),
  newStatus: z.string().trim().min(1).max(60),
  newEvidence: z.string().trim().max(500).optional(),
  serviceProvider: stellarPublicKeySchema,
});

export const approveMilestoneSchema = z.object({
  contractId: sorobanContractIdSchema,
  milestoneIndex: z.string().regex(/^\d+$/, "milestoneIndex must be a non-negative integer string."),
  approver: stellarPublicKeySchema,
  newEvidence: z.string().trim().max(500).optional(),
});

export const releaseMilestoneSchema = z.object({
  contractId: sorobanContractIdSchema,
  releaseSigner: stellarPublicKeySchema,
  milestoneIndex: z.string().regex(/^\d+$/, "milestoneIndex must be a non-negative integer string."),
});

export const sendTransactionSchema = z.object({
  signedXdr: z.string().trim().min(20, "Signed transaction XDR is required."),
});
