import { describe, expect, it } from "vitest";
import { Keypair } from "@stellar/stellar-sdk";
import {
  createProjectSchema,
  isValidSorobanContractId,
  isValidStellarPublicKey,
  milestoneReviewSchema,
} from "@/lib/validation/schemas";
import { sha256Hex, sanitizeFileName } from "@/lib/security/crypto";

describe("Stellar address & Soroban contract validation", () => {
  it("accepts valid Stellar Ed25519 public keys and rejects malformed ones", () => {
    const kp = Keypair.random();
    expect(isValidStellarPublicKey(kp.publicKey())).toBe(true);
    expect(isValidStellarPublicKey("GABC123")).toBe(false);
    expect(isValidStellarPublicKey(kp.secret())).toBe(false);
    expect(isValidStellarPublicKey("")).toBe(false);
  });

  it("validates Soroban contract IDs", () => {
    expect(
      isValidSorobanContractId("CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA")
    ).toBe(true);
    expect(isValidSorobanContractId("GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5")).toBe(
      false
    );
  });
});

describe("Project creation validation", () => {
  const approver = Keypair.random().publicKey();
  const provider = Keypair.random().publicKey();
  const releaseSigner = Keypair.random().publicKey();

  it("accepts valid multi-milestone project where milestone sum equals goal", () => {
    const parsed = createProjectSchema.safeParse({
      name: "Clean Water Borehole Project",
      description: "Install two community boreholes with solar pumps in rural district.",
      goal_amount: 150,
      asset_code: "USDC",
      platform_fee: 0,
      provider_wallet: provider,
      approver_wallet: approver,
      release_signer_wallet: releaseSigner,
      is_public: true,
      milestones: [
        {
          title: "Hydrogeological survey",
          description: "Complete drilling survey and submit report.",
          amount: 50,
          sequence: 1,
        },
        {
          title: "Pump commissioning",
          description: "Install pump and hand over to community committee.",
          amount: 100,
          sequence: 2,
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects mismatched milestone totals", () => {
    const parsed = createProjectSchema.safeParse({
      name: "Clean Water Borehole Project",
      description: "Install two community boreholes with solar pumps in rural district.",
      goal_amount: 200,
      asset_code: "USDC",
      provider_wallet: provider,
      approver_wallet: approver,
      release_signer_wallet: releaseSigner,
      milestones: [
        {
          title: "Survey",
          description: "Survey and testing report.",
          amount: 50,
          sequence: 1,
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects duplicate or non-contiguous milestone sequences", () => {
    const parsed = createProjectSchema.safeParse({
      name: "Community Clinic Solar",
      description: "Provide backup solar power for rural maternity clinic.",
      goal_amount: 100,
      asset_code: "EURC",
      provider_wallet: provider,
      approver_wallet: approver,
      release_signer_wallet: releaseSigner,
      milestones: [
        {
          title: "Phase 1",
          description: "Deliver panels and batteries.",
          amount: 50,
          sequence: 1,
        },
        {
          title: "Phase 3",
          description: "Commission inverter.",
          amount: 50,
          sequence: 3,
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});

describe("Milestone review & evidence crypto helpers", () => {
  it("requires a rejection reason when rejecting a milestone", () => {
    expect(
      milestoneReviewSchema.safeParse({ decision: "rejected", reason: "" }).success
    ).toBe(false);
    expect(
      milestoneReviewSchema.safeParse({
        decision: "rejected",
        reason: "Missing signed completion certificate.",
      }).success
    ).toBe(true);
    expect(
      milestoneReviewSchema.safeParse({ decision: "approved", reason: "" }).success
    ).toBe(true);
  });

  it("computes deterministic SHA-256 digests and sanitizes filenames", () => {
    const digest = sha256Hex(Buffer.from("grantlock-evidence-sample"));
    expect(digest).toMatch(/^[a-f0-9]{64}$/);
    expect(sha256Hex(Buffer.from("grantlock-evidence-sample"))).toBe(digest);
    expect(sanitizeFileName("../../secret report (final).pdf")).toBe(
      ".._.._secret_report__final_.pdf"
    );
  });
});
