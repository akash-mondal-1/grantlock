import { z } from "zod";
import { StrKey } from "@stellar/stellar-sdk";

export interface SupportedAsset {
  code: "USDC" | "EURC";
  name: string;
  issuer: string;
  sacAddress?: string;
  network: "testnet";
  decimals: number;
  description: string;
}

export const SUPPORTED_TESTNET_ASSETS: Record<SupportedAsset["code"], SupportedAsset> = {
  USDC: {
    code: "USDC",
    name: "USD Coin (Stellar Testnet)",
    issuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
    sacAddress: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
    network: "testnet",
    decimals: 7,
    description: "Circle Testnet USDC — primary stablecoin supported by Trustless Work.",
  },
  EURC: {
    code: "EURC",
    name: "Euro Coin (Stellar Testnet)",
    issuer: "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO",
    network: "testnet",
    decimals: 7,
    description: "Circle Testnet EURC supported by Trustless Work.",
  },
};

export const uuidSchema = z.string().uuid("Invalid identifier format.");

export function isUuid(value: string): boolean {
  return uuidSchema.safeParse(value).success;
}

export function isValidStellarPublicKey(value: string): boolean {
  if (!/^G[A-Z2-7]{55}$/.test(value)) return false;
  try {
    return StrKey.isValidEd25519PublicKey(value);
  } catch {
    return false;
  }
}

export function isValidSorobanContractId(value: string): boolean {
  if (!/^C[A-Z2-7]{55}$/.test(value)) return false;
  try {
    return StrKey.isValidContract(value);
  } catch {
    return false;
  }
}

export const stellarPublicKeySchema = z
  .string()
  .trim()
  .refine(isValidStellarPublicKey, {
    message: "Must be a valid Stellar public key starting with G (56 characters).",
  });

export const sorobanContractIdSchema = z
  .string()
  .trim()
  .refine(isValidSorobanContractId, {
    message: "Must be a valid Soroban contract ID starting with C (56 characters).",
  });

export const positiveAmountSchema = z
  .number({ invalid_type_error: "Amount must be a number." })
  .finite("Amount must be finite.")
  .positive("Amount must be greater than zero.")
  .max(10_000_000, "Amount exceeds Testnet project limit.")
  .refine((val) => Math.round(val * 1e7) === Math.round(val * 10_000_000), {
    message: "Amount supports up to 7 decimal places.",
  });

export const createMilestoneInputSchema = z.object({
  title: z.string().trim().min(3, "Milestone title must be at least 3 characters.").max(120),
  description: z.string().trim().min(5, "Milestone description must be at least 5 characters.").max(600),
  amount: positiveAmountSchema,
  sequence: z.number().int().min(1).max(50),
  receiver_wallet: stellarPublicKeySchema.optional(),
});

export const createProjectSchema = z
  .object({
    name: z.string().trim().min(3, "Project name must be at least 3 characters.").max(140),
    description: z.string().trim().min(10, "Social purpose description must be at least 10 characters.").max(2000),
    public_summary: z.string().trim().max(500).optional().default(""),
    goal_amount: positiveAmountSchema,
    asset_code: z.enum(["USDC", "EURC"]).default("USDC"),
    platform_fee: z.number().min(0).max(20).default(0),
    provider_wallet: stellarPublicKeySchema,
    approver_wallet: stellarPublicKeySchema,
    release_signer_wallet: stellarPublicKeySchema,
    platform_wallet: stellarPublicKeySchema.optional(),
    dispute_resolver_wallet: stellarPublicKeySchema.optional(),
    is_public: z.boolean().default(true),
    milestones: z
      .array(createMilestoneInputSchema)
      .min(1, "At least 1 milestone is required.")
      .max(20, "Maximum 20 milestones supported per project."),
  })
  .superRefine((data, ctx) => {
    const seenSeq = new Set<number>();
    for (let i = 0; i < data.milestones.length; i++) {
      const m = data.milestones[i];
      if (seenSeq.has(m.sequence)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["milestones", i, "sequence"],
          message: `Duplicate milestone order ${m.sequence}.`,
        });
      }
      seenSeq.add(m.sequence);
    }

    const sorted = [...seenSeq].sort((a, b) => a - b);
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i] !== i + 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["milestones"],
          message: "Milestone ordering must be contiguous starting from 1 (1, 2, 3...).",
        });
        break;
      }
    }

    const totalStroops = Math.round(data.goal_amount * 1e7);
    const sumStroops = data.milestones.reduce((acc, m) => acc + Math.round(m.amount * 1e7), 0);
    if (totalStroops !== sumStroops) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["milestones"],
        message: `Milestone amounts (${(sumStroops / 1e7).toFixed(2)}) must equal target funding amount (${(totalStroops / 1e7).toFixed(2)}).`,
      });
    }
  });

export const milestoneReviewSchema = z
  .object({
    decision: z.enum(["approved", "rejected"]),
    reason: z.string().trim().max(1000).optional().default(""),
    public_update: z.string().trim().max(500).optional().default(""),
  })
  .superRefine((val, ctx) => {
    if (val.decision === "rejected" && val.reason.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "A rejection reason of at least 5 characters is required.",
      });
    }
  });

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type MilestoneReviewInput = z.infer<typeof milestoneReviewSchema>;
