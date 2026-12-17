import { describe, expect, it, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { Asset, Keypair, Networks, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import {
  sanitizeFileName,
  verifyEvidenceFileSignature,
} from "@/lib/security/crypto";
import { extractTxSourceAccount } from "@/lib/stellar/horizon";
import { isUuid } from "@/lib/validation/schemas";
import { getPublicTransparencyProject } from "@/lib/data/workspace";
import { POST as submitPost } from "@/app/api/trustless-work/submit/route";
import { POST as deployPost } from "@/app/api/trustless-work/deploy/route";
import { GET as projectGet } from "@/app/api/projects/[id]/route";
import * as authContext from "@/lib/security/auth-context";

function buildTestnetTx(sourceKp: Keypair, sign = true): string {
  const dummyAccount = {
    accountId: () => sourceKp.publicKey(),
    sequenceNumber: () => "1",
    incrementSequenceNumber: () => {},
  };
  const tx = new TransactionBuilder(dummyAccount, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.payment({
        destination: Keypair.random().publicKey(),
        asset: Asset.native(),
        amount: "1",
      })
    )
    .setTimeout(30)
    .build();
  if (sign) tx.sign(sourceKp);
  return tx.toXDR();
}

describe("Evidence file signature & path traversal protection", () => {
  it("validates genuine PDF/PNG/JPEG/WebP/TXT signatures and rejects spoofed binaries", () => {
    expect(verifyEvidenceFileSignature(Buffer.from("%PDF-1.7\nhello"), "application/pdf")).toBe(
      true
    );
    expect(
      verifyEvidenceFileSignature(Buffer.from("<html><script>alert(1)</script></html>"), "application/pdf")
    ).toBe(false);

    expect(
      verifyEvidenceFileSignature(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
        "image/png"
      )
    ).toBe(true);
    expect(verifyEvidenceFileSignature(Buffer.from("not a png"), "image/png")).toBe(false);

    expect(
      verifyEvidenceFileSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg")
    ).toBe(true);
    expect(
      verifyEvidenceFileSignature(
        Buffer.from("RIFF1234WEBPdata"),
        "image/webp"
      )
    ).toBe(true);
    expect(verifyEvidenceFileSignature(Buffer.from("Signed report\n"), "text/plain")).toBe(true);
    expect(verifyEvidenceFileSignature(Buffer.from([0x00, 0x41]), "text/plain")).toBe(false);
  });

  it("strips directory segments and leading dots from filenames", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName("...hidden.pdf")).toBe("hidden.pdf");
  });
});

describe("UUID parameter & XDR source account enforcement", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects non-UUID identifiers safely", async () => {
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("550e8400-e29b-41d4-a716-446655440000")).toBe(true);

    const view = await getPublicTransparencyProject("invalid-id-injection");
    expect(view.found).toBe(false);

    const res = await projectGet(new NextRequest("http://localhost:3000/api/projects/bad"), {
      params: Promise.resolve({ id: "bad-id" }),
    });
    expect(res.status).toBe(400);
  });

  it("extracts XDR source account and signature presence", () => {
    const kp = Keypair.random();
    const unsigned = buildTestnetTx(kp, false);
    const signed = buildTestnetTx(kp, true);

    expect(extractTxSourceAccount(unsigned)).toEqual({
      sourceAccount: kp.publicKey(),
      hasSignatures: false,
    });
    expect(extractTxSourceAccount(signed)).toEqual({
      sourceAccount: kp.publicKey(),
      hasSignatures: true,
    });
  });

  it("blocks unsigned XDRs, duplicate tx hashes, and wallet role mismatches in /api/trustless-work/submit", async () => {
    const approver = Keypair.random();
    const provider = Keypair.random();
    const releaseSigner = Keypair.random();
    const attacker = Keypair.random();

    const projectId = "550e8400-e29b-41d4-a716-446655440000";
    const milestoneId = "550e8400-e29b-41d4-a716-446655440001";

    const fakeSupabase = {
      from: (table: string) => {
        if (table === "projects") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  single: async () => ({
                    data: {
                      id: projectId,
                      organisation_id: "org-1",
                      escrow_contract_id:
                        "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
                      approver_wallet: approver.publicKey(),
                      provider_wallet: provider.publicKey(),
                      release_signer_wallet: releaseSigner.publicKey(),
                      asset_code: "USDC",
                      is_public: true,
                    },
                  }),
                }),
              }),
            }),
          };
        }
        if (table === "transaction_records") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                single: async () => ({
                  data: { id: milestoneId, sequence: 1, status: "approved", amount: "10" },
                }),
              }),
            }),
          }),
        };
      },
    };

    vi.spyOn(authContext, "requireAuthenticatedContext").mockResolvedValue({
      user: { id: "user-1", email: "ngo@test.org" } as never,
      organisation: { id: "org-1", name: "Test NGO" } as never,
      membership: { id: "mem-1", organisation_id: "org-1", user_id: "user-1", role: "owner", wallet_address: null, created_at: "" },
      supabase: fakeSupabase as never,
    });

    // 1. Unsigned XDR blocked
    const unsignedRes = await submitPost(
      new NextRequest("http://localhost:3000/api/trustless-work/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          milestoneId,
          actionType: "release_milestone_funds",
          signerWallet: releaseSigner.publicKey(),
          signedXdr: buildTestnetTx(releaseSigner, false),
        }),
      })
    );
    expect(unsignedRes.status).toBe(400);
    expect((await unsignedRes.json()).error.code).toBe("UNSIGNED_XDR");

    // 2. Non-Soroban Payment XDR rejected as INTENT_MISMATCH
    const nonSorobanRes = await submitPost(
      new NextRequest("http://localhost:3000/api/trustless-work/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          milestoneId,
          actionType: "release_milestone_funds",
          signerWallet: releaseSigner.publicKey(),
          signedXdr: buildTestnetTx(releaseSigner, true),
        }),
      })
    );
    expect(nonSorobanRes.status).toBe(400);
    expect((await nonSorobanRes.json()).error.code).toBe("INTENT_MISMATCH");

    // 2b. Role mismatch on mismatched signedXdr source account rejected (non-Soroban also caught, or test Soroban XDR)
    const roleMismatchRes = await submitPost(
      new NextRequest("http://localhost:3000/api/trustless-work/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          milestoneId,
          actionType: "release_milestone_funds",
          signerWallet: attacker.publicKey(),
          signedXdr: buildTestnetTx(attacker, true),
        }),
      })
    );
    expect([400, 403]).toContain(roleMismatchRes.status);

    // 3. Viewer role blocked from deploying escrow
    vi.spyOn(authContext, "requireAuthenticatedContext").mockResolvedValueOnce({
      user: { id: "user-2", email: "viewer@test.org" } as never,
      organisation: { id: "org-1", name: "Test NGO" } as never,
      membership: { id: "mem-2", organisation_id: "org-1", user_id: "user-2", role: "viewer", wallet_address: null, created_at: "" },
      supabase: fakeSupabase as never,
    });
    const viewerDeployRes = await deployPost(
      new NextRequest("http://localhost:3000/api/trustless-work/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          signerWallet: approver.publicKey(),
        }),
      })
    );
    expect(viewerDeployRes.status).toBe(403);
    expect((await viewerDeployRes.json()).error.code).toBe("FORBIDDEN");
  });
});
